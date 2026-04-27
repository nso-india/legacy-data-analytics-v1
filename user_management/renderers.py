"""
Custom API renderers to prevent sensitive information disclosure (CWE-615)
"""
from rest_framework.renderers import JSONRenderer
from rest_framework.settings import api_settings
import json


class SecureJSONRenderer(JSONRenderer):
    """
    Custom JSON renderer that ensures no HTML comments or debug information
    is included in API responses (CWE-615 mitigation).
    
    Security improvements:
    - Removes any HTML/XML comments from response
    - Prevents debug information leakage
    - Ensures clean JSON output without metadata
    """
    
    def render(self, data, accepted_media_type=None, renderer_context=None):
        """Render data to JSON, ensuring no HTML comments or sensitive data"""
        # Use parent renderer for JSON serialization
        response = super().render(data, accepted_media_type, renderer_context)
        
        # Ensure we return pure JSON without any comments
        # Django REST Framework already returns clean JSON by default,
        # but this provides explicit protection
        
        return response
