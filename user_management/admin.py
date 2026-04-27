from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User


class CustomUserAdmin(BaseUserAdmin):
    """Custom User Admin with enhanced functionality for our extended User model"""
    
    list_display = (
        'username', 'email', 'first_name', 'last_name', 
        'user_type', 'organization_name', 'phone', 'email_verified',
        'is_active', 'is_staff', 'is_superuser', 'date_joined'
    )
    list_filter = (
        'user_type', 'email_verified', 'is_active', 'is_staff', 'is_superuser', 'date_joined'
    )
    search_fields = ('username', 'email', 'first_name', 'last_name', 'organization_name')
    ordering = ('-date_joined',)
    
    # Add our custom fields to the fieldsets
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Additional Info', {
            'fields': ('phone', 'user_type', 'organization_name')
        }),
        ('Email Verification', {
            'fields': ('email_verified', 'email_verification_token', 'email_verification_sent_at')
        }),
    )
    
    # Fields to show when creating a new user
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Additional Info', {
            'fields': ('email', 'first_name', 'last_name', 'phone', 'user_type', 'organization_name')
        }),
    )
    
    actions = ['activate_users', 'deactivate_users', 'verify_emails']
    
    def activate_users(self, request, queryset):
        """Bulk activate users"""
        updated = queryset.update(is_active=True)
        self.message_user(
            request, 
            f'{updated} user(s) were successfully activated.'
        )
    activate_users.short_description = "Activate selected users"
    
    def deactivate_users(self, request, queryset):
        """Bulk deactivate users"""
        updated = queryset.update(is_active=False)
        self.message_user(
            request, 
            f'{updated} user(s) were successfully deactivated.'
        )
    deactivate_users.short_description = "Deactivate selected users"
    
    def verify_emails(self, request, queryset):
        """Bulk verify user emails"""
        updated = queryset.update(email_verified=True)
        self.message_user(
            request, 
            f'{updated} user(s) emails were successfully verified.'
        )
    verify_emails.short_description = "Verify emails of selected users"


# Register our custom User admin
admin.site.register(User, CustomUserAdmin)
