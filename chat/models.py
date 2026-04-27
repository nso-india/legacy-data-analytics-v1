from django.db import models
from django.conf import settings
from django.utils import timezone
import uuid

class Chat(models.Model):
    MODE_CHOICES = [
        ('general', 'General Chat'),
        ('table_specific', 'Table Specific Chat'),
    ]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='chats')
    title = models.CharField(max_length=100)
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default='general')
    selected_tables = models.JSONField(null=True, blank=True)  # List of selected table names for table-specific chats
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        mode_indicator = "📊" if self.mode == 'table_specific' else "💬"
        return f"{mode_indicator} {self.user.username} - {self.title}"
    
    def get_room_group_name(self):
        """Return the WebSocket room group name for this chat"""
        return f"chat_{self.id}"


class TableDataSnapshot(models.Model):
    """Stores the DataFrame data returned by Vanna for table-specific chats"""
    
    chat = models.ForeignKey(Chat, on_delete=models.CASCADE, related_name='data_snapshots')
    table_name = models.CharField(max_length=255, null=True, blank=True)  # To identify which table
    caption_text = models.TextField(null=True, blank=True)  # Caption from ExtractedTableMapping
    columns = models.JSONField()
    data_json = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = "Table Data Snapshot"
        verbose_name_plural = "Table Data Snapshots"
    
    def __str__(self):
        return f"Snapshot for {self.chat.title} ({len(self.columns)} cols)"

class Message(models.Model):
    ROLE_CHOICES = [
        ('user', 'User'),
        ('assistant', 'Assistant'),
    ]
    
    chat = models.ForeignKey(Chat, on_delete=models.CASCADE, related_name='messages')
    role = models.CharField(max_length=10, choices=ROLE_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.chat.title} - {self.role}: {self.content[:50]}..."

class Language(models.Model):
    """Model to store supported languages for chat responses"""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=10, unique=True, help_text="Language code (e.g., 'en', 'hi', 'kn')")
    name = models.CharField(max_length=100, help_text="Language name (e.g., 'English', 'Hindi', 'Kannada')")
    is_active = models.BooleanField(default=True, help_text="Whether this language is available for selection")
    display_order = models.IntegerField(default=0, help_text="Order in which to display in dropdown (lower = first)")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['display_order', 'name']
        verbose_name = 'Language'
        verbose_name_plural = 'Languages'

    def __str__(self):
        return self.name
