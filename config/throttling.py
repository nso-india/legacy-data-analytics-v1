"""
Custom throttle classes with rate limit headers for auditing (CWE-770)
"""
from rest_framework.throttling import UserRateThrottle, AnonRateThrottle


class UserRateThrottleWithHeaders(UserRateThrottle):
    """
    User rate throttle that adds X-RateLimit headers to responses
    for transparency and auditing purposes (CWE-770 mitigation)
    """
    
    def allow_request(self, request, view):
        # Call parent to check rate limit
        allowed = super().allow_request(request, view)
        
        # Add rate limit info to request for middleware to use
        try:
            request.rate_limit_limit = self.num_requests
            request.rate_limit_remaining = max(0, self.num_requests - len(self.history))
            if hasattr(self, 'wait') and callable(self.wait):
                wait_time = self.wait()
                request.rate_limit_reset = int(wait_time) if wait_time else 0
            else:
                request.rate_limit_reset = 0
        except (AttributeError, TypeError):
            pass
        
        return allowed


class AnonRateThrottleWithHeaders(AnonRateThrottle):
    """
    Anonymous rate throttle that adds X-RateLimit headers to responses
    for transparency and auditing purposes (CWE-770 mitigation)
    """
    
    def allow_request(self, request, view):
        # Call parent to check rate limit
        allowed = super().allow_request(request, view)
        
        # Add rate limit info to request for middleware to use
        try:
            request.rate_limit_limit = self.num_requests
            request.rate_limit_remaining = max(0, self.num_requests - len(self.history))
            if hasattr(self, 'wait') and callable(self.wait):
                wait_time = self.wait()
                request.rate_limit_reset = int(wait_time) if wait_time else 0
            else:
                request.rate_limit_reset = 0
        except (AttributeError, TypeError):
            pass
        
        return allowed
