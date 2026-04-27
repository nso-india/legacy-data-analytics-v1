from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet
from rest_framework.pagination import PageNumberPagination
from rest_framework.throttling import SimpleRateThrottle, AnonRateThrottle, UserRateThrottle
from django.http import StreamingHttpResponse, FileResponse, Http404
from django.conf import settings
import os
import mimetypes
import logging
from django.db import connection

from .models import UploadedFile, Comment, ExtractedTableMapping, ChangeLog
from .serializers import (
    UploadedFileSerializer,
    UserProfileSerializer,
    DocLingJSONSerializer,
    CommentSerializer,
    ExtractedTableMappingSerializer,
    ChangeLogSerializer,
)

from .tasks import process_reviewed_file
from .utils import cleanup_file_data

logger = logging.getLogger(__name__)


class UploadUserRateThrottle(SimpleRateThrottle):
    """Throttle authenticated file uploads to prevent storage exhaustion.
    
    Uses 'upload_user' scope from settings (20 uploads/hour per user).
    """
    scope = 'upload_user'
    
    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            return self.cache_format % {
                'scope': self.scope,
                'ident': request.user.pk
            }
        return None


class UploadAnonRateThrottle(SimpleRateThrottle):
    """Throttle anonymous file uploads by IP to prevent abuse.
    
    Uses 'upload_anon' scope from settings (5 uploads/hour per IP).
    """
    scope = 'upload_anon'
    
    def get_cache_key(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return self.get_ident(request)
        return None


class FileUploadView(generics.ListCreateAPIView):
    authentication_classes = [JWTAuthentication]
    # Throttle classes removed - using default API throttle rates instead

    queryset = UploadedFile.objects.all()
    serializer_class = UploadedFileSerializer

    def post(self, request, *args, **kwargs):
        files = request.FILES.getlist("file")  # "file" must match the form field name
        other_info = request.data.get("other_info", {})

        results = []
        errors = []

        for file in files:
            data = {"file": file, "other_info": other_info}
            serializer = self.get_serializer(data=data)
            if serializer.is_valid():
                serializer.save()
                results.append(serializer.data)
            else:
                errors.append(serializer.errors)

        if errors:
            return Response(
                {"success": results, "errors": errors},
                status=status.HTTP_207_MULTI_STATUS,
            )
        return Response(results, status=status.HTTP_201_CREATED)


class FileReview(APIView):
    """
    API view for reviewing files.
    """

    authentication_classes = [JWTAuthentication]

    def post(self, request, file_id):
        # file_id now comes from the URL parameter
        if not file_id:
            return Response(
                {"detail": "File ID is required."}, status=status.HTTP_400_BAD_REQUEST
            )

        try:
            file_obj = UploadedFile.objects.get(pk=file_id)
        except UploadedFile.DoesNotExist:
            return Response(
                {"detail": "File not found."}, status=status.HTTP_404_NOT_FOUND
            )

        file_obj.reviewed = True
        file_obj.save()

        process_reviewed_file.delay(file_id)

        return Response(
            {"detail": "File reviewed successfully."}, status=status.HTTP_200_OK
        )


class ProfileView(APIView):
    """
    API view for retrieving the current user's profile information.
    Returns only the username and email fields.
    """

    authentication_classes = [JWTAuthentication]

    def get(self, request):
        """Get the current user's profile information"""
        # The user is already authenticated via JWT, so request.user is available
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)


class RawFileView(APIView):
    """
    API view for retrieving the raw, unprocessed file content.
    Returns the actual file content.
    """

    authentication_classes = [JWTAuthentication]

    def get(self, request, id):
        try:
            file_obj = UploadedFile.objects.get(pk=id)
        except UploadedFile.DoesNotExist:
            raise Http404("File not found")

        # Check if file exists on disk
        if not file_obj.file or not os.path.exists(file_obj.file.path):
            return Response(
                {"detail": "File does not exist on disk."},
                status=status.HTTP_404_NOT_FOUND,
            )

        content_type, _ = mimetypes.guess_type(file_obj.file.path)
        if not content_type:
            content_type = "application/octet-stream"

        response = FileResponse(
            open(file_obj.file.path, "rb"), content_type=content_type
        )

        filename = os.path.basename(file_obj.file.name)
        # Set to inline for viewing in browser instead of forcing download
        response["Content-Disposition"] = f'inline; filename="{filename}"'

        return response


class ProcessedFileView(APIView):
    """
    API view for retrieving the file after Docling processing.
    Returns the processed file data in a structured format.
    """

    authentication_classes = [JWTAuthentication]

    def get(self, request, pk):
        try:
            file_obj = UploadedFile.objects.get(pk=pk)
        except UploadedFile.DoesNotExist:
            raise Http404("File not found")

        if not file_obj.docling_json:
            return Response(
                {"detail": "File has not been processed yet."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        docling_data = file_obj.docling_json.copy() if file_obj.docling_json else {}
        
        if "tables" in docling_data:
            table_mappings = ExtractedTableMapping.objects.filter(file=file_obj).order_by('created_at')
            
            for index, table in enumerate(docling_data.get("tables", [])):
                if index < len(table_mappings):
                    mapping = table_mappings[index]
                    table["caption_text"] = mapping.caption_text
                    table["table_name"] = mapping.table_name

        return Response(
            {
                "id": file_obj.id,
                "file_name": file_obj.file_name,
                "uploaded_at": file_obj.uploaded_at,
                "status": file_obj.status,
                "docling_data": docling_data,
            }
        )


class DocLingJSONView(APIView):
    """
    API view for retrieving DocLing JSON data for a specific file by ID
    """

    authentication_classes = [JWTAuthentication]

    def get(self, request, file_id):
        """
        Retrieve DocLing JSON data for a file with the given ID
        """
        try:
            file = UploadedFile.objects.get(id=file_id)
            serializer = DocLingJSONSerializer(file)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except UploadedFile.DoesNotExist:
            return Response(
                {"detail": "File not found"}, status=status.HTTP_404_NOT_FOUND
            )


class AICommentsView(APIView):
    """
    API view for retrieving AI-generated comments for a specific file
    """

    authentication_classes = [JWTAuthentication]
    serializer_class = CommentSerializer

    def get(self, request, **kwargs):
        """
        Retrieve AI comments for a file with the given ID
        """
        file_id = kwargs.get("file_id")
        try:
            file = UploadedFile.objects.get(id=file_id)
            comments = Comment.objects.filter(file=file)

            serializer = self.serializer_class(comments, many=True)
            final_data = {
                "file_id": file_id,
                "file_name": file.file_name,
                "comments": serializer.data,
            }
            return Response(final_data, status=status.HTTP_200_OK)
        except UploadedFile.DoesNotExist:
            return Response(
                {"detail": "File not found"}, status=status.HTTP_404_NOT_FOUND
            )


class ExtractedTableMappingView(ModelViewSet):
    """
    API viewset for managing Extracted Table Mappings
    """

    authentication_classes = [JWTAuthentication]
    serializer_class = ExtractedTableMappingSerializer
    queryset = ExtractedTableMapping.objects.all()

    def get_queryset(self):
        """
        Optionally restricts the returned mappings to a given file,
        by filtering against a `file_id` query parameter in the URL.
        """
        queryset = super().get_queryset()
        file_id = self.request.query_params.get("file_id")
        if file_id is not None:
            queryset = queryset.filter(file__id=file_id)
        return queryset


from rest_framework.throttling import AnonRateThrottle
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page


class TotalTablesRateThrottle(AnonRateThrottle):
    """Scoped throttle for the /api/total-tables-indexed/ endpoint.

    Uses the "total_tables" scope which is configured in
    REST_FRAMEWORK.DEFAULT_THROTTLE_RATES in settings.py.
    """
    scope = 'total_tables'


@method_decorator(cache_page(60), name='dispatch')
class TotalTablesIndexedView(APIView):
    """
    API view for retrieving the total number of tables indexed in the system.

    Protections added:
    - Scoped rate limit (TotalTablesRateThrottle)
    - Short server-side cache (60 seconds)
    - Keeps the DB query minimal (.count())
    """
    permission_classes = []
    authentication_classes = []
    throttle_classes = [TotalTablesRateThrottle]

    def get(self, request):
        """Get the total count of indexed tables"""
        try:
            # Only count tables from fully COMPLETED files
            total_count = ExtractedTableMapping.objects.filter(
                file__status='COMPLETED'
            ).exclude(caption_text__isnull=True).exclude(caption_text='').count()
            return Response(
                {
                    "total_tables_indexed": total_count,
                    "message": "Total tables indexed retrieved successfully"
                },
                status=status.HTTP_200_OK
            )
        except Exception as e:
            return Response(
                {"detail": f"Error retrieving table count: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ListAllTablesView(APIView):
    """
    Returns paginated indexed tables ordered alphabetically.

    Query params:
        page      (int, default 1)
        page_size (int, default 10, max 50)
    """
    permission_classes = []
    authentication_classes = []

    def get(self, request):
        try:
            try:
                page = max(1, int(request.query_params.get('page', 1)))
                page_size = min(50, max(1, int(request.query_params.get('page_size', 10))))
            except (ValueError, TypeError):
                page = 1
                page_size = 10

            qs = (
                ExtractedTableMapping.objects
                .select_related('file')
                .filter(file__status='COMPLETED')
                .exclude(caption_text__isnull=True)
                .exclude(caption_text='')
                .values('table_name', 'caption_text', 'summary_text', 'file__file_name', 'file__file')
                .order_by('caption_text')
            )
            total_count = qs.count()
            total_pages = max(1, (total_count + page_size - 1) // page_size)
            page = min(page, total_pages)
            offset = (page - 1) * page_size
            mappings = qs[offset:offset + page_size]

            tables = []
            for m in mappings:
                file_url = f"{settings.MEDIA_URL}{m['file__file']}" if m.get('file__file') else ''
                tables.append({
                    'table_name': m['table_name'],
                    'pdf_file_name': m.get('file__file_name', ''),
                    'pdf_url': file_url,
                    'caption': m.get('caption_text', ''),
                    'summary': m.get('summary_text', ''),
                })
            return Response({
                'tables': tables,
                'total_tables_found': total_count,
                'total_pages': total_pages,
                'page': page,
                'page_size': page_size,
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FileDeleteView(APIView):
    """
    API view for deleting uploaded files and all associated data.
    Removes file from filesystem, database, Qdrant, and PostgreSQL tables.
    """

    authentication_classes = [JWTAuthentication]

    def delete(self, request, file_id):
        """
        Delete an uploaded file and all its associated data.

        Args:
            file_id: ID of the file to delete

        Returns:
            Response with deletion status
        """
        try:
            # Get the file object
            file_obj = UploadedFile.objects.get(pk=file_id)
        except UploadedFile.DoesNotExist:
            return Response(
                {"detail": "File not found."}, status=status.HTTP_404_NOT_FOUND
            )

        # Get all table names associated with this file
        table_mappings = ExtractedTableMapping.objects.filter(file=file_obj)
        table_names = [mapping.table_name for mapping in table_mappings]

        # Store file info for response
        file_name = file_obj.file_name
        file_path = file_obj.file.path if file_obj.file else None
        file_size = file_obj.file_size
        uploaded_by = file_obj.uploaded_by

        # Clean up external data (Qdrant and PostgreSQL tables)
        cleanup_results = cleanup_file_data(file_id, table_names)

        # Delete the file from filesystem
        file_deleted = False
        if file_path and os.path.exists(file_path):
            try:
                os.remove(file_path)
                file_deleted = True
                logger.info(f"Successfully deleted file from filesystem: {file_path}")
            except Exception as e:
                logger.error(f"Failed to delete file from filesystem: {str(e)}")

        # Delete the database record (this will cascade delete related records)
        try:
            file_obj.delete()
            logger.info(f"Successfully deleted file record from database: {file_id}")
            
            # Update user storage quota if file was uploaded by an authenticated user
            if uploaded_by:
                uploaded_by.total_storage_bytes = max(0, uploaded_by.total_storage_bytes - file_size)
                uploaded_by.file_count = max(0, uploaded_by.file_count - 1)
                uploaded_by.save(update_fields=['total_storage_bytes', 'file_count'])
                logger.info(f"Updated user quota for {uploaded_by.email}: -{file_size} bytes, -{1} file")
        except Exception as e:
            logger.error(f"Failed to delete file record from database: {str(e)}")
            return Response(
                {
                    "detail": "Failed to delete file record from database.",
                    "error": str(e),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # Prepare response
        response_data = {
            "message": f"File '{file_name}' deleted successfully.",
            "file_id": file_id,
            "file_name": file_name,
            "deletion_status": {
                "database_record": True,
                "filesystem": file_deleted,
                "qdrant": cleanup_results.get("qdrant_deleted", False),
                "postgres_tables": cleanup_results.get("postgres_deleted", False),
                "tables_removed": table_names,
            },
        }

        # Add any errors to response
        if cleanup_results.get("errors"):
            response_data["warnings"] = cleanup_results["errors"]

        # Determine response status
        if (
            cleanup_results.get("qdrant_deleted", True)
            and cleanup_results.get("postgres_deleted", True)
            and file_deleted
        ):
            return Response(response_data, status=status.HTTP_200_OK)
        else:
            response_data["message"] = (
                f"File '{file_name}' partially deleted. Check warnings for details."
            )
            return Response(response_data, status=status.HTTP_207_MULTI_STATUS)


class ChangeLogPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 50


class ChangeLogView(ModelViewSet):
    """
    ViewSet for managing ChangeLog entries.
    Provides CRUD operations for change logs with filtering by file.
    """

    authentication_classes = [JWTAuthentication]
    serializer_class = ChangeLogSerializer
    queryset = ChangeLog.objects.all()
    pagination_class = ChangeLogPagination

    def get_queryset(self):
        """
        Filter change logs by file_id if provided in query parameters.
        """
        queryset = ChangeLog.objects.all()
        file_id = self.request.query_params.get("file_id", None)

        if file_id is not None:
            try:
                queryset = queryset.filter(file__id=file_id)
            except ValueError:
                # If file_id is not a valid integer, return empty queryset
                queryset = ChangeLog.objects.none()

        return queryset.order_by("-timestamp")

    def create(self, request, *args, **kwargs):
        """
        Create a new change log entry.
        """
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class SQLDumpView(APIView):
    """Download SQL dump for a single table (production-ready with streaming)"""
    authentication_classes = [JWTAuthentication]
    
    def post(self, request):
        table_name = request.data.get('table_name')
        
        if not table_name:
            return Response({
                'error': 'table_name is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate that table exists
        if not ExtractedTableMapping.objects.filter(table_name=table_name).exists():
            return Response({
                'error': 'Table not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Return streaming response for memory efficiency
        response = StreamingHttpResponse(
            self._generate_dump(table_name),
            content_type='application/sql'
        )
        response['Content-Disposition'] = f'attachment; filename="{table_name}_dump.sql"'
        return response
    
    def _generate_dump(self, table_name):
        """Generator that yields SQL dump chunks for streaming"""
        try:
            # Use SQLAlchemy engine to connect to file_data_db where tables are stored
            from django.conf import settings
            from sqlalchemy import text
            
            with settings.SQLALCHEMY_ENGINE.connect() as conn:
                # Get column information
                result = conn.execute(text("""
                    SELECT column_name, data_type, is_nullable
                    FROM information_schema.columns 
                    WHERE table_name = :table_name 
                    ORDER BY ordinal_position
                """), {"table_name": table_name})
                columns_info = result.fetchall()
                
                if not columns_info:
                    yield "-- Error: Table has no columns\n"
                    return
                
                # Build CREATE TABLE with proper types and constraints
                column_defs = []
                for col_name, data_type, is_nullable in columns_info:
                    # Map PostgreSQL types to SQL types
                    sql_type = self._map_postgres_type(data_type)
                    nullable = "" if is_nullable == 'YES' else " NOT NULL"
                    column_defs.append(f"{col_name} {sql_type}{nullable}")
                
                create_stmt = f"CREATE TABLE IF NOT EXISTS {table_name} ({', '.join(column_defs)});\n\n"
                yield create_stmt
                
                # Get data in batches for memory efficiency
                result = conn.execute(text(f"SELECT * FROM {table_name}"))
                batch_size = 5000  # Larger batches for better performance
                
                while True:
                    rows = result.fetchmany(batch_size)
                    if not rows:
                        break
                    
                    # Build INSERT statements for this batch
                    insert_lines = []
                    for row in rows:
                        escaped_values = []
                        for value in row:
                            if value is None:
                                escaped_values.append('NULL')
                            elif isinstance(value, str):
                                escaped_values.append(f"'{value.replace(chr(39), chr(39)*2)}'")  # Escape single quotes
                            else:
                                escaped_values.append(repr(value))  # Safe representation
                        
                        values_str = ', '.join(escaped_values)
                        insert_lines.append(f"INSERT INTO {table_name} VALUES ({values_str});")
                    
                    # Yield batch of INSERTs
                    yield '\n'.join(insert_lines) + '\n'
                    
        except Exception as e:
            yield f"-- Error generating dump: {str(e)}\n"
    
    def _map_postgres_type(self, postgres_type):
        """Map PostgreSQL data types to standard SQL types"""
        type_lower = postgres_type.lower()
        
        if 'integer' in type_lower or 'int' in type_lower:
            return 'INTEGER'
        elif 'bigint' in type_lower:
            return 'BIGINT'
        elif 'smallint' in type_lower:
            return 'SMALLINT'
        elif 'serial' in type_lower:
            return 'SERIAL'
        elif 'bigserial' in type_lower:
            return 'BIGSERIAL'
        elif 'float' in type_lower or 'double' in type_lower or 'real' in type_lower:
            return 'REAL'
        elif 'numeric' in type_lower or 'decimal' in type_lower:
            return 'NUMERIC'
        elif 'boolean' in type_lower or 'bool' in type_lower:
            return 'BOOLEAN'
        elif 'date' in type_lower:
            return 'DATE'
        elif 'time' in type_lower:
            return 'TIME'
        elif 'timestamp' in type_lower:
            return 'TIMESTAMP'
        elif 'json' in type_lower:
            return 'JSON'
        elif 'uuid' in type_lower:
            return 'UUID'
        else:
            return 'TEXT'  # Default to TEXT for strings and unknown types