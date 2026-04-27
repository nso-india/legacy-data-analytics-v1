from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404
from django.contrib.auth import get_user_model
from .models import Chat, Message, TableDataSnapshot
from rest_framework.permissions import AllowAny
from .serializers import ChatSerializer, ChatDetailSerializer, MessageSerializer, TableDataSnapshotSerializer, LanguageSerializer
from user_management.permissions import IsStaffUser
from uploader.models import ExtractedTableMapping
import pandas as pd
from django.conf import settings

User = get_user_model()


class ChatDetailAPIView(generics.RetrieveAPIView):
    """Get a single chat with its data snapshots"""
    serializer_class = ChatDetailSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = 'chat_id'
    lookup_url_kwarg = 'chat_id'

    def get_queryset(self):
        # Optimize query with prefetch
        queryset = Chat.objects.select_related('user').prefetch_related('messages', 'data_snapshots')
        return queryset.filter(user=self.request.user)
    
    def get_object(self):
        chat_id = self.kwargs['chat_id']
        return get_object_or_404(self.get_queryset(), id=chat_id)


class ChatListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = ChatSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Optimize query with select_related and prefetch_related
        queryset = Chat.objects.select_related('user').prefetch_related('messages')

        # BOLA fix — scope to token identity by default.
        # The ?user= query param is an admin-only privilege; honour it only for
        # staff/superusers so that ordinary users can never resolve another
        # user's chats by supplying a foreign ID.  All ownership checks are
        # enforced at the data layer (filter on both object ID and owner).
        requested_user_id = self.request.query_params.get("user")
        if requested_user_id:
            # Role-gate: only staff/superusers may query on behalf of another user.
            if not (self.request.user.is_staff or self.request.user.is_superuser):
                raise PermissionDenied(
                    "Only administrators may filter chats by user ID."
                )
            # Verify the target user exists, then filter by ownership.
            target_user = get_object_or_404(User, id=requested_user_id)
            return queryset.filter(user=target_user).order_by('-updated_at')


        return queryset.filter(user=self.request.user).order_by('-updated_at')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class MessageListAPIView(generics.ListAPIView):
    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        chat_id = self.kwargs['chat_id']

        # BOLA fix — scope to token identity by default.
        # ?user= is an admin/staff param; only staff and superusers may use it.
        # Every chat lookup always includes BOTH the chat ID AND the owner so
        # one user can never resolve another user's record.
        requested_user_id = self.request.query_params.get("user")
        if requested_user_id:
            # Role-gate: only staff/superusers may query another user's messages.
            if not (self.request.user.is_staff or self.request.user.is_superuser):
                raise PermissionDenied(
                    "Only administrators may filter messages by user ID."
                )
            target_user = get_object_or_404(User, id=requested_user_id)
            # Ownership enforced: match both chat ID and owner.
            chat = get_object_or_404(Chat, id=chat_id, user=target_user)
            return Message.objects.filter(chat=chat)

        # Default: derive owner exclusively from the JWT/session token.
        # Ownership enforced: match both chat ID and owner.
        chat = get_object_or_404(Chat, id=chat_id, user=self.request.user)
        return Message.objects.filter(chat=chat)


class LanguageListView(generics.ListAPIView):
    """API endpoint to list all active languages"""
    serializer_class = LanguageSerializer
    permission_classes = [AllowAny]
    queryset = __import__('chat').models.Language.objects.filter(is_active=True).order_by('display_order','name')


class ChatDeleteAPIView(generics.DestroyAPIView):
    permission_classes = [IsAuthenticated]

    def destroy(self, request, *args, **kwargs):
        chat_id = self.kwargs['chat_id']
        try:
            chat = Chat.objects.get(id=chat_id, user=request.user)
            chat.delete()
            return Response({'message': 'Chat deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        except Chat.DoesNotExist:
            return Response({'error': 'Chat not found'}, status=status.HTTP_404_NOT_FOUND)

class CreateTableSpecificChatView(APIView):
    """Create a new table-specific chat from existing message with Vanna data"""
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        try:
            import json
            
            message_id = request.data.get('message_id')
            title = request.data.get('title', 'Table Chat')
            
            if not message_id:
                return Response({
                    'error': 'message_id is required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Get the message
            try:
                message = Message.objects.get(id=message_id)
            except Message.DoesNotExist:
                return Response({
                    'error': 'Message not found'
                }, status=status.HTTP_404_NOT_FOUND)
            
            # Verify user owns the message's chat
            if message.chat.user != request.user:
                return Response({
                    'error': 'Unauthorized'
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Parse message content to get vanna_response
            try:
                content = json.loads(message.content)
                vanna_response = content.get('data_response')
                
                if not vanna_response or 'dataframe' not in vanna_response:
                    return Response({
                        'error': 'Message does not contain table data'
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                # Parse dataframe (it's a markdown table from Vanna)
                import pandas as pd
                from io import StringIO
                
                df_markdown = vanna_response['dataframe']
                
                # Parse markdown table using pandas
                # Remove the first column (index) if it exists
                lines = df_markdown.strip().split('\n')
                # Skip separator line (line with ----)
                lines = [line for line in lines if not line.strip().startswith('|---')]
                
                # Parse using pandas read_csv with pipe delimiter
                df = pd.read_csv(StringIO('\n'.join(lines)), sep='|', skipinitialspace=True)
                # Remove first and last columns (they're empty due to leading/trailing pipes)
                df = df.iloc[:, 1:-1]
                # Strip whitespace from column names
                df.columns = df.columns.str.strip()
                # Strip whitespace from all string values
                df = df.applymap(lambda x: x.strip() if isinstance(x, str) else x)
                
                # Convert to columns and data format
                columns = df.columns.tolist()
                data = df.values.tolist()
                
            except (json.JSONDecodeError, KeyError, AttributeError, TypeError, ValueError) as e:
                return Response({
                    'error': f'Failed to parse message data: {str(e)}'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Create chat
            chat = Chat.objects.create(
                user=request.user,
                title=title,
                mode='table_specific'
            )
            
            # Create data snapshot
            TableDataSnapshot.objects.create(
                chat=chat,
                columns=columns,
                data_json=data
            )
            
            # Return chat details
            serializer = ChatSerializer(chat)
            return Response({
                'chat_id': chat.id,
                'chat': serializer.data,
                'message': 'Table-specific chat created successfully'
            }, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            return Response({
                'error': f'Failed to create chat: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class CreateChatWithSelectedTablesView(APIView):
    """Create a new chat with user-selected tables"""
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        try:
            table_names = request.data.get('table_names', [])
            max_tables = getattr(settings, 'MAX_SELECTED_TABLES', 10)  # Add to settings
            
            if not table_names:
                return Response({
                    'error': 'table_names is required and cannot be empty'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if len(table_names) > max_tables:
                return Response({
                    'error': f'Maximum {max_tables} tables allowed'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Validate that tables exist
            existing_tables = ExtractedTableMapping.objects.filter(
                table_name__in=table_names
            ).values_list('table_name', flat=True)
            
            if len(existing_tables) != len(table_names):
                missing = set(table_names) - set(existing_tables)
                return Response({
                    'error': f'Some tables not found: {list(missing)}'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Create chat
            chat = Chat.objects.create(
                user=request.user,
                title='Selected Tables Chat',
                mode='table_specific',
                selected_tables=table_names
            )
            
            # Create data snapshots for each selected table
            for table_name in table_names:
                try:
                    # Query the table, get all rows for snapshot (removed LIMIT)
                    df = pd.read_sql(f"SELECT * FROM {table_name}", con=settings.SQLALCHEMY_ENGINE)
                    columns = df.columns.tolist()
                    data = df.values.tolist()
                    
                    caption_text = ''
                    try:
                        table_mapping = ExtractedTableMapping.objects.get(table_name=table_name)
                        caption_text = table_mapping.caption_text or ''
                    except ExtractedTableMapping.DoesNotExist:
                        pass
                    
                    TableDataSnapshot.objects.create(
                        chat=chat,
                        table_name=table_name,
                        caption_text=caption_text,
                        columns=columns,
                        data_json=data
                    )
                except Exception as e:
                    # If table query fails, skip (table might not exist or query error)
                    pass
            
            serializer = ChatSerializer(chat)
            return Response({
                'chat_id': chat.id,
                'chat': serializer.data,
                'message': 'Chat with selected tables created successfully'
            }, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            return Response({
                'error': f'Failed to create chat: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)