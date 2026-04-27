import json
from rest_framework import serializers
from .models import Chat, Message, TableDataSnapshot, Language


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ['id', 'role', 'content', 'created_at']
        read_only_fields = ['id', 'created_at']
    
    def get_content(self, obj):
        return json.loads(obj.content) if obj.content else obj.content

class TableDataSnapshotSerializer(serializers.ModelSerializer):
    row_count = serializers.SerializerMethodField()
    column_count = serializers.SerializerMethodField()
    
    class Meta:
        model = TableDataSnapshot
        fields = ['id', 'table_name', 'caption_text', 'columns', 'data_json', 'row_count', 'column_count', 'created_at']
        read_only_fields = ['id', 'created_at']
    
    def get_row_count(self, obj):
        return len(obj.data_json) if obj.data_json else 0
    
    def get_column_count(self, obj):
        return len(obj.columns) if obj.columns else 0

class ChatSerializer(serializers.ModelSerializer):
    message_count = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = Chat
        fields = ['id', 'title', 'mode', 'selected_tables', 'created_at', 'updated_at', 'message_count', 'last_message']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_message_count(self, obj):
        return obj.messages.count()

    def get_last_message(self, obj):
        last_message = obj.messages.order_by('-created_at').first()
        if last_message:
            # Only return minimal info - role and truncated content
            content = last_message.content
            if len(content) > 100:
                content = content[:100] + '...'
            return {
                'id': last_message.id,
                'role': last_message.role,
                'content': content,
                'created_at': last_message.created_at.isoformat()
            }
        return None


class LanguageSerializer(serializers.ModelSerializer):
    class Meta:
        model = __import__('chat').models.Language
        fields = ['id', 'code', 'name', 'is_active', 'display_order']
        read_only_fields = ['id']


class ChatDetailSerializer(serializers.ModelSerializer):
    messages = MessageSerializer(many=True, read_only=True)
    data_snapshots = TableDataSnapshotSerializer(many=True, read_only=True)
    message_count = serializers.SerializerMethodField()

    class Meta:
        model = Chat
        fields = ['id', 'title', 'mode', 'selected_tables', 'created_at', 'updated_at', 'message_count', 'messages', 'data_snapshots']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_message_count(self, obj):
        return obj.messages.count()