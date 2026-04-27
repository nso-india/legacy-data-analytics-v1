"""
Middleware to prevent concurrent sessions by validating JWT tokens (CWE-384)
"""
from django.utils.deprecation import MiddlewareMixin
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from django.http import JsonResponse
from django.contrib.auth import get_user_model

User = get_user_model()


class ConcurrentSessionMiddleware(MiddlewareMixin):
    """
    Middleware to prevent concurrent sessions by validating the JWT token's JTI 
    matches the user's current active session.
    
    Security: CWE-384 - Session fixation prevention
    """
    
    def process_request(self, request):
        """Validate JWT token JTI on every authenticated request"""
        
        # Skip validation for certain paths
        skip_paths = [
            '/api/token/',          # Login endpoint
            '/api/token/refresh/',  # Token refresh endpoint
            '/api/signup/',         # Signup endpoint
            '/admin/',              # Django admin
            '/static/',             # Static files
            '/media/',              # Media files
            '/health/',             # Health check
        ]
        
        # Skip if path should be ignored
        if any(request.path.startswith(path) for path in skip_paths):
            return None
        
        # Only check authenticated requests with Authorization header
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        if not auth_header.startswith('Bearer '):
            return None
        
        try:
            # Extract and validate JWT token
            jwt_auth = JWTAuthentication()
            validated_token = jwt_auth.get_validated_token(auth_header.split(' ')[1])
            user = jwt_auth.get_user(validated_token)
            
            # Get JTI from token
            token_jti = str(validated_token.get('jti', ''))
            
            # Check if this token matches the user's current active session
            if user.current_jwt_jti and user.current_jwt_jti != token_jti:
                return JsonResponse(
                    {
                        'error': 'Session invalidated',
                        'detail': 'This session has been terminated because a new login was detected. Please log in again.'
                    },
                    status=401
                )
        
        except (InvalidToken, TokenError):
            # Let the normal authentication handle invalid tokens
            pass
        except User.DoesNotExist:
            pass
        except Exception:
            # Don't break the request if middleware fails
            pass
        
        return None
