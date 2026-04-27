from rest_framework import serializers
from django.contrib.auth import get_user_model
import os
import uuid
from .models import ExtractedTableMapping, UploadedFile, Comment, ChangeLog
from .tasks import process_uploaded_file

# Final-extension allow-list (keeps server-side checks authoritative)
ALLOWED_FILE_EXTENSIONS = {
    'pdf', 'xlsx', 'xls', 'csv',
    'png', 'jpg', 'jpeg', 'tif', 'tiff',
    'docx', 'doc', 'txt'
}

# Dangerous extensions that should NEVER appear anywhere in the filename
DANGEROUS_EXTENSIONS = {
    'exe', 'bat', 'cmd', 'com', 'pif', 'scr', 'vbs', 'js', 'jar',
    'sh', 'bash', 'zsh', 'php', 'php3', 'php4', 'php5', 'phtml',
    'asp', 'aspx', 'jsp', 'jspx', 'py', 'pyc', 'rb', 'pl', 'cgi',
    'dll', 'so', 'dylib', 'app', 'deb', 'rpm', 'dmg', 'pkg', 'iso'
}

# MIME type allow-list (must match the file extension)
ALLOWED_MIME_TYPES = {
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',  # xlsx
    'application/vnd.ms-excel',  # xls
    'text/csv',
    'image/png',
    'image/jpeg',
    'image/tiff',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',  # docx
    'application/msword',  # doc
    'text/plain',
}

User = get_user_model()


class UploadedFileSerializer(serializers.ModelSerializer):
    file_name = serializers.CharField(source="file.name", read_only=True)
    other_info = serializers.JSONField(required=False)

    class Meta:
        model = UploadedFile
        fields = (
            "id",
            "file",
            "file_name",
            "uploaded_at",
            "other_info",
            "status",
        )
        read_only_fields = (
            "id",
            "uploaded_at",
            "status",
        )

    def validate_file(self, value):
        """Server-side validation: allow-list for final extension, double-extension detection, and MIME type check."""
        original_name = getattr(value, 'name', '') or ''
        if '.' not in original_name:
            raise serializers.ValidationError('Uploaded file must have an extension')
        
        # 1. Check final extension against allow-list
        final_ext = original_name.rsplit('.', 1)[-1].lower()
        if final_ext not in ALLOWED_FILE_EXTENSIONS:
            raise serializers.ValidationError(
                f'Unsupported file extension: .{final_ext}. Allowed types: {", ".join(sorted(ALLOWED_FILE_EXTENSIONS))}'
            )
        
        # 2. Double extension detection — check all intermediate parts
        # Split by '.' and examine every segment that looks like an extension.
        # Example: "file.php.pdf" → parts = ['file', 'php', 'pdf']
        # We check 'php' (index 1) against DANGEROUS_EXTENSIONS.
        parts = original_name.split('.')
        if len(parts) > 2:
            # Check all intermediate parts (everything except the first name and the final extension)
            for part in parts[1:-1]:
                if part.lower() in DANGEROUS_EXTENSIONS:
                    raise serializers.ValidationError(
                        f'Dangerous double extension detected: "{part}" is not allowed in filenames. '
                        f'Please rename your file to remove ".{part}" from the name.'
                    )
        
        # 3. MIME type validation (content_type provided by the browser)
        mime_type = getattr(value, 'content_type', None)
        if mime_type and mime_type not in ALLOWED_MIME_TYPES:
            raise serializers.ValidationError(
                f'Unsupported file type: {mime_type}. The file content does not match allowed types.'
            )
        
        # Check file size
        file_size = value.size
        max_file_size = 50 * 1024 * 1024  # 50MB per file
        if file_size > max_file_size:
            raise serializers.ValidationError(
                f"File size ({file_size / (1024*1024):.2f}MB) exceeds maximum allowed size (50MB)"
            )
        
        # Check per-user storage quota for authenticated users
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            from django.conf import settings
            max_storage = settings.MAX_STORAGE_PER_USER_MB * 1024 * 1024  # convert MB to bytes
            max_files = settings.MAX_FILES_PER_USER
            
            user = request.user
            if user.file_count >= max_files:
                raise serializers.ValidationError(
                    f"File quota exceeded. Maximum {max_files} files per user. Please delete old files."
                )
            
            if user.total_storage_bytes + file_size > max_storage:
                used_mb = user.total_storage_bytes / (1024 * 1024)
                raise serializers.ValidationError(
                    f"Storage quota exceeded. You've used {used_mb:.2f}MB of {settings.MAX_STORAGE_PER_USER_MB}MB. Please delete old files."
                )
        
        return value

    def create(self, validated_data):
        file = validated_data.get("file")
        original_name = file.name
        file_size = file.size

        # Store file information - keep original filename (already validated)
        validated_data["file_name"] = original_name
        validated_data["file_size"] = file_size
        validated_data["other_info"] = validated_data.get("other_info", {})
        
        # Track uploaded_by for quota management
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            validated_data['uploaded_by'] = request.user

        # Create the UploadedFile record with original filename (validation already passed)
        uploaded_file = super().create(validated_data)
        
        # Update user storage quota if authenticated
        if uploaded_file.uploaded_by:
            user = uploaded_file.uploaded_by
            user.total_storage_bytes += file_size
            user.file_count += 1
            user.save(update_fields=['total_storage_bytes', 'file_count'])

        # Trigger background processing
        process_uploaded_file.delay(uploaded_file.id)
        return uploaded_file


class UserProfileSerializer(serializers.ModelSerializer):
    """
    A simple serializer for viewing user profile information.
    Only includes username and email.
    """

    class Meta:
        model = User
        fields = ("username", "email")
        read_only_fields = fields  # All fields are read-only for profile viewing


class DocLingJSONSerializer(serializers.ModelSerializer):
    """
    Serializer for returning DocLing JSON data from uploaded files
    """

    class Meta:
        model = UploadedFile
        fields = ("id", "file_name", "docling_json")
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        docling_json = data.get("docling_json")
        # Ensure 'pages' property exists
        if docling_json is not None and "pages" not in docling_json:
            # Try to create pages from texts array if available
            if (
                isinstance(docling_json.get("texts"), list)
                and len(docling_json["texts"]) > 0
            ):
                docling_json["pages"] = {
                    str(i + 1): text for i, text in enumerate(docling_json["texts"])
                }
            elif docling_json.get("body") is not None:
                docling_json["pages"] = {"1": docling_json["body"]}
            else:
                docling_json["pages"] = {}
        
        # Add caption_text from ExtractedTableMapping to each table
        if docling_json is not None and "tables" in docling_json:
            # Fetch all table mappings for this file, ordered by creation (matches table index)
            table_mappings = ExtractedTableMapping.objects.filter(file=instance).order_by('created_at')
            
            # Match tables by index - table mappings are created in the same order as tables
            for index, table in enumerate(docling_json.get("tables", [])):
                if index < len(table_mappings):
                    mapping = table_mappings[index]
                    # Add caption_text and table_name directly to the table object
                    table["caption_text"] = mapping.caption_text
                    table["table_name"] = mapping.table_name
        
        data["docling_json"] = docling_json
        return data


class CommentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Comment
        fields = (
            "id",
            "comment",
            "comment_type",
            "target_ref",
            "source_ref",
            "created_at",
            "status",
        )
        read_only_fields = ("id", "created_at", "status")


class ExtractedTableMappingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExtractedTableMapping
        fields = (
            "id",
            "file",
            "table_name",
            "caption_text",
            "summary_text",
            "created_at",
        )
        read_only_fields = (
            "id",
            "file",
            "created_at",
            "table_name",
        )


class ChangeLogSerializer(serializers.ModelSerializer):

    class Meta:
        model = ChangeLog
        fields = (
            "id",
            "change_type",
            "target_ref",
            "source_ref",
            "old_data",
            "new_data",
            "comment_id",
            "user_id",
            "timestamp",
            "additional_info",
        )
        read_only_fields = ("id", "timestamp")