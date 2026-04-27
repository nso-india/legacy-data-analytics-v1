"""
Custom exception handler to prevent sensitive information disclosure (CWE-209)
"""
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
import logging

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """
    Custom exception handler that returns generic error messages to users
    while logging detailed errors server-side (CWE-209 mitigation).
    
    Security improvements:
    - Prevents exposure of sensitive error details (stack traces, file paths)
    - Returns generic user-friendly error messages
    - Logs detailed errors server-side for debugging
    """
    response = exception_handler(exc, context)
    
    # Get the view that raised the exception
    view = context.get('view', None)
    request = context.get('request', None)
    
    if response is not None:
        logger.error(
            f"API Error in {view.__class__.__name__ if view else 'Unknown'}: "
            f"{exc.__class__.__name__}: {str(exc)}",
            exc_info=True,
            extra={
                'request': request,
                'view': view.__class__.__name__ if view else None,
                'status_code': response.status_code
            }
        )
        
        if response.status_code >= 500:
            response.data = {
                'error': 'An internal server error occurred. Please try again later.',
                'status_code': response.status_code
            }
        
        # For 400-level errors, ensure no sensitive data in response
        elif response.status_code >= 400:
            # Keep the error message but sanitize it
            if isinstance(response.data, dict):
                # Remove any keys that might contain sensitive info
                sensitive_keys = ['sql', 'query', 'traceback', 'exception', 'path']
                for key in sensitive_keys:
                    if key in response.data:
                        del response.data[key]
    else:
        # Unhandled exception - log and return generic error
        logger.error(
            f"Unhandled exception in {view.__class__.__name__ if view else 'Unknown'}: "
            f"{exc.__class__.__name__}: {str(exc)}",
            exc_info=True,
            extra={
                'request': request,
                'view': view.__class__.__name__ if view else None
            }
        )
        
        # Return generic error response
        response = Response(
            {
                'error': 'An unexpected error occurred. Please try again later.',
                'status_code': status.HTTP_500_INTERNAL_SERVER_ERROR
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
    
    return response
