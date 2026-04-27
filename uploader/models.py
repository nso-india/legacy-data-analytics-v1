from django.db import models
from django.conf import settings

from .constants import FILE_STATUS, PENDING, COMMENT_TYPES, COMMENT_STATUS, COMMENT_PENDING


class UploadedFile(models.Model):
    file = models.FileField(upload_to="uploads/")
    file_name = models.TextField()
    file_size = models.BigIntegerField(default=0)  # size in bytes
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='uploaded_files'
    )
    status = models.CharField(
        max_length=255,
        choices=FILE_STATUS,
        default=PENDING,
    )
    docling_json = models.JSONField(null=True, blank=True)
    reviewed = models.BooleanField(default=False)
    other_info = models.JSONField(null=True, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.file_name

    class Meta:
        verbose_name = "Uploaded File"
        verbose_name_plural = "Uploaded Files"
        ordering = ["-uploaded_at"]


class Comment(models.Model):
    file = models.ForeignKey(UploadedFile, on_delete=models.CASCADE, related_name="comments")
    comment = models.TextField()
    existing_text = models.TextField(null=True, blank=True)
    comment_type = models.CharField(max_length=20, choices=COMMENT_TYPES, default="EDIT")
    target_ref = models.TextField(null=True, blank=True)
    source_ref = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        choices=COMMENT_STATUS,
        default=COMMENT_PENDING,
    )


class ExtractedTableMapping(models.Model):
    file = models.ForeignKey(
        UploadedFile, on_delete=models.CASCADE, related_name="extracted_tables"
    )
    table_name = models.TextField()
    caption_text = models.TextField(null=True, blank=True)
    summary_text = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Table {self.table_name} from {self.file.file_name}"

    class Meta:
        verbose_name = "Extracted Table Mapping"
        verbose_name_plural = "Extracted Table Mappings"
        ordering = ["-created_at"]


class ChangeLog(models.Model):
    """Model to track changes made to uploaded files through WebSocket connections"""
    
    CHANGE_TYPES = (
        ('update', 'Update Data'),
        ('merge_table', 'Merge Table'),
        ('add_row', 'Add Row'),
        ('add_column', 'Add Column'),
        ('delete_row', 'Delete Row'),
        ('delete_column', 'Delete Column'),
        ('comment_edit', 'Comment Edit'),
        ('comment_remove', 'Comment Remove'),
        ('comment_table_merge', 'Comment Table Merge'),
        ('comment_undo', 'Comment Undo'),
    )
    
    file = models.ForeignKey(
        UploadedFile,
        on_delete=models.CASCADE,
        related_name="change_logs"
    )
    change_type = models.CharField(max_length=30, choices=CHANGE_TYPES)
    target_ref = models.TextField(help_text="Reference to the target element being modified")
    source_ref = models.TextField(null=True, blank=True, help_text="Reference to source element (for merge operations)")
    old_data = models.JSONField(null=True, blank=True, help_text="Data before the change")
    new_data = models.JSONField(null=True, blank=True, help_text="Data after the change")
    comment_id = models.IntegerField(null=True, blank=True, help_text="Associated comment ID if applicable")
    user_id = models.IntegerField(null=True, blank=True, help_text="User who made the change")
    timestamp = models.DateTimeField(auto_now_add=True)
    additional_info = models.JSONField(null=True, blank=True, help_text="Any additional metadata about the change")
    
    def __str__(self):
        return f"{self.change_type} on {self.file.file_name} at {self.timestamp}"
    
    class Meta:
        verbose_name = "Change Log"
        verbose_name_plural = "Change Logs"
        ordering = ["-timestamp"]
