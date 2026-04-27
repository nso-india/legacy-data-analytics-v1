from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
import uuid

class User(AbstractUser):
    """Extended User model with additional fields for signup"""
    USER_TYPE_CHOICES = [
        ('individual', 'Individual'),
        ('company', 'Company'),
    ]
    
    # Additional signup fields
    phone = models.CharField(max_length=15, blank=True, null=True)
    user_type = models.CharField(max_length=20, choices=USER_TYPE_CHOICES, default='individual')
    organization_name = models.CharField(max_length=255, blank=True, null=True)
    
    # Email verification fields
    email_verified = models.BooleanField(default=False)
    email_verification_token = models.UUIDField(default=uuid.uuid4, editable=False)
    email_verification_sent_at = models.DateTimeField(null=True, blank=True)
    
    # Storage quota tracking (prevent storage exhaustion attacks)
    total_storage_bytes = models.BigIntegerField(default=0)
    file_count = models.IntegerField(default=0)
    
    # Account lockout tracking (CWE-307: prevent brute force attacks)
    failed_login_attempts = models.IntegerField(default=0)
    account_locked_until = models.DateTimeField(null=True, blank=True)
    last_failed_login = models.DateTimeField(null=True, blank=True)
    
    # Password reset fields
    password_reset_token = models.UUIDField(null=True, blank=True)
    password_reset_sent_at = models.DateTimeField(null=True, blank=True)

    # Session tracking (prevent concurrent sessions - CWE-384)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    current_session_key = models.CharField(max_length=255, null=True, blank=True)
    current_jwt_jti = models.CharField(max_length=255, null=True, blank=True)  # Track active JWT token
    last_session_created = models.DateTimeField(null=True, blank=True)
    
    # Override email to be required and unique
    email = models.EmailField(unique=True)
    
    # Make email the primary identifier instead of username
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    def save(self, *args, **kwargs):
        # Auto-generate username from email if not provided
        if not self.username:
            self.username = self.email.split('@')[0]
        super().save(*args, **kwargs)
    
    def is_email_verification_valid(self):
        """Check if email verification token is still valid (24 hours)"""
        if not self.email_verification_sent_at:
            return True
        
        time_diff = timezone.now() - self.email_verification_sent_at
        return time_diff.total_seconds() < 24 * 60 * 60  # 24 hours
    
    def is_account_locked(self):
        """Check if account is currently locked due to failed login attempts"""
        if not self.account_locked_until:
            return False
        return timezone.now() < self.account_locked_until
    
    def record_failed_login(self):
        """Record a failed login attempt and lock account if threshold exceeded"""
        self.failed_login_attempts += 1
        self.last_failed_login = timezone.now()
        
        # Lock account for 30 minutes after 5 failed attempts
        if self.failed_login_attempts >= 5:
            self.account_locked_until = timezone.now() + timezone.timedelta(minutes=30)
        
        self.save(update_fields=['failed_login_attempts', 'last_failed_login', 'account_locked_until'])
    
    def reset_failed_login_attempts(self):
        """Reset failed login counter on successful login"""
        self.failed_login_attempts = 0
        self.account_locked_until = None
        self.last_failed_login = None
        self.save(update_fields=['failed_login_attempts', 'account_locked_until', 'last_failed_login'])
    
    def update_session_info(self, session_key, ip_address, jwt_jti=None):
        """Update session tracking on successful login to prevent concurrent sessions"""
        self.current_session_key = session_key
        self.current_jwt_jti = jwt_jti
        self.last_login_ip = ip_address
        self.last_session_created = timezone.now()
        self.last_login = timezone.now()
        self.save(update_fields=['current_session_key', 'current_jwt_jti', 'last_login_ip', 'last_session_created', 'last_login'])
    
    def invalidate_previous_sessions(self):
        """Invalidate all previous sessions when logging in from a new location"""
        from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
        
        # Blacklist all outstanding tokens for this user
        outstanding_tokens = OutstandingToken.objects.filter(user=self)
        for token in outstanding_tokens:
            BlacklistedToken.objects.get_or_create(token=token)
    
    def __str__(self):
        return f"{self.email} ({self.get_full_name() or self.username})"
