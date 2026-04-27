import secrets


class SecurityHeadersMiddleware:
    """
    Middleware to add/remove security headers and prevent version disclosure.

    Security improvements (CWE-200, CWE-693):
    - Removes X-Powered-By header
    - Removes Server version information
    - Prevents Django version disclosure
    - Adds comprehensive security headers
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        csp_nonce = secrets.token_urlsafe(16)
        request.csp_nonce = csp_nonce

        response = self.get_response(request)

        for header in ['X-Powered-By', 'X-Django-Version']:
            if header in response:
                del response[header]

        if 'X-Content-Type-Options' not in response:
            response['X-Content-Type-Options'] = 'nosniff'

        if 'X-XSS-Protection' not in response:
            response['X-XSS-Protection'] = '1; mode=block'

        if 'Referrer-Policy' not in response:
            response['Referrer-Policy'] = 'strict-origin-when-cross-origin'

        if 'Permissions-Policy' not in response:
            response['Permissions-Policy'] = 'geolocation=(self), microphone=(self), camera=(self)'

        if 'Content-Security-Policy' not in response:
            response['Content-Security-Policy'] = (
                "default-src 'self'; "
                f"script-src 'self' 'nonce-{csp_nonce}'; "
                "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                "font-src 'self' https://fonts.gstatic.com data:; "
                "img-src 'self' data: https:; "
                "connect-src 'self' wss: https:; "
                "frame-ancestors 'none'; "
                "base-uri 'self'; "
                "form-action 'self'; "
                "object-src 'none'; "
                "upgrade-insecure-requests;"
            )

        return response


class RateLimitHeaderMiddleware:
    """
    Middleware to add X-RateLimit headers to API responses
    for transparency and CWE-770 audit trail.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)

        if hasattr(request, 'rate_limit_limit'):
            response['X-RateLimit-Limit'] = str(request.rate_limit_limit)

        if hasattr(request, 'rate_limit_remaining'):
            response['X-RateLimit-Remaining'] = str(request.rate_limit_remaining)

        if hasattr(request, 'rate_limit_reset'):
            response['X-RateLimit-Reset'] = str(int(request.rate_limit_reset))

        return response
