"""
Custom JWT token serializers and views to prevent sensitive information disclosure (CWE-200)
and implement account lockout (CWE-307)
"""
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.utils import timezone
import uuid

User = get_user_model()


class SecureTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Custom JWT serializer that removes sensitive user_id from token payload
    and implements account lockout to prevent brute force attacks.
    
    Security improvements:
    - CWE-200: Removes sequential user_id to prevent user enumeration
    - CWE-307: Implements account lockout after 5 failed attempts
    - Uses UUID-based jti (JWT ID) for opaque identification
    """
    
    def validate(self, attrs):
        """Validate credentials, check account lockout, and manage concurrent sessions"""
        # Get the user by email (username field)
        email = attrs.get(self.username_field)
        
        try:
            user = User.objects.get(email=email)
            
            # Check if account is locked (CWE-307 mitigation)
            if user.is_account_locked():
                lockout_remaining = user.account_locked_until - timezone.now()
                minutes_remaining = int(lockout_remaining.total_seconds() / 60)
                raise serializers.ValidationError(
                    f'Account temporarily locked due to multiple failed login attempts. '
                    f'Please try again in {minutes_remaining} minutes.'
                )
        except User.DoesNotExist:
            # Don't reveal whether user exists (CWE-200 mitigation)
            pass
        
        # Attempt authentication
        try:
            data = super().validate(attrs)
            
            # Successful login - handle session management
            if hasattr(self, 'user'):
                # Get client IP from request
                request = self.context.get('request')
                ip_address = self.get_client_ip(request) if request else None
                
                # ALWAYS invalidate previous sessions (CWE-384: Session fixation prevention)
                # This prevents multiple concurrent logins regardless of IP address
                self.user.invalidate_previous_sessions()
                
                # Reset failed login attempts
                self.user.reset_failed_login_attempts()
                
                # Get JTI from the ACCESS token for tracking (not refresh token)
                # Access tokens are used for API calls, so we track their JTI
                access_token = data.get('access')
                import jwt
                decoded = jwt.decode(access_token, options={"verify_signature": False})
                jwt_jti = str(decoded.get('jti', ''))
                
                # Update session tracking info
                session_key = str(uuid.uuid4())  # Generate unique session identifier
                self.user.update_session_info(session_key, ip_address, jwt_jti)
            
            return data
            
        except Exception as e:
            # Failed login - record attempt
            try:
                user = User.objects.get(email=email)
                user.record_failed_login()
            except User.DoesNotExist:
                pass
            
            # Re-raise the original exception
            raise e
    
    def get_client_ip(self, request):
        """Extract client IP address from request"""
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip
    
    @classmethod
    def get_token(cls, user):
        """
        Generate JWT token with secure, non-sequential identifier and minimal sensitive data.
        
        Security improvements (CWE-200, CWE-359):
        - Removes all sequential/database identifiers
        - Only includes authorization-critical claims (is_staff, is_superuser)
        - No personal identifiable information (PII) like names, phone numbers, etc.
        - Uses email in 'sub' claim (already configured via USER_ID_FIELD)
        """
        token = super().get_token(user)
        
        # Remove ALL potentially sensitive identifiers (CWE-200, CWE-359)
        sensitive_keys = ['user_id', 'id', 'pk', 'username', 'first_name', 'last_name', 
                         'phone', 'phone_number', 'address', 'password']
        
        for key in sensitive_keys:
            if key in token:
                del token[key]
        
        # Only include authorization-critical information (not PII)
        # These are needed for role-based access control
        token['is_staff'] = user.is_staff
        token['is_superuser'] = user.is_superuser
        
        # Note: 'sub' claim contains email (USER_ID_FIELD) - required for user identification
        # This is acceptable as email is authentication credential, not PII
        
        return token


class SecureTokenObtainPairView(TokenObtainPairView):
    """
    Custom token view using secure serializer.
    Returns JWT tokens without exposing sequential user IDs.
    """
    serializer_class = SecureTokenObtainPairSerializer
