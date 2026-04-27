"""
Email utilities for user management
"""

from django.core.mail import send_mail
from django.conf import settings
from django.template.loader import render_to_string
from django.utils.html import strip_tags
import logging

logger = logging.getLogger(__name__)


def send_verification_email(user, request=None):
    """Send email verification email to user"""
    try:
        # Build the verification URL - always use DOMAIN setting if available
        domain = getattr(settings, "DOMAIN", None)
        if domain:
            protocol = "https"  # Always use HTTPS for frontend domain
        elif request:
            domain = request.get_host()
            protocol = "https" if request.is_secure() else "http"
        else:
            domain = "localhost:8002"
            protocol = "https" if not settings.DEBUG else "http"

        # Always use the configured frontend URL for verification links
        # This ensures emails point to the frontend, not the API backend
        frontend_url = getattr(settings, 'FRONTEND_URL', 'https://103.48.42.95')
        
        verification_url = (
            f"{frontend_url}/verify-email?"
            f"email={user.email}&token={user.email_verification_token}"
        )

        # Email subject
        subject = "Verify Your Email - MOSPI Account"

        # Email context
        context = {
            "user": user,
            "verification_url": verification_url,
            "site_name": "MOSPI",
        }

        # Try to render HTML template, fallback to plain text
        try:
            html_message = render_to_string("emails/verification_email.html", context)
            plain_message = strip_tags(html_message)
        except Exception:
            # Fallback to plain text if template doesn't exist
            plain_message = f"""
Hello {user.first_name or user.username},

Welcome to MOSPI! Please verify your email address by clicking the link below:

{verification_url}

This link will expire in 24 hours.

If you didn't create an account with us, please ignore this email.

Best regards,
The MOSPI Team
"""
            html_message = None

        # Send email
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=False,
        )

        logger.info(f"Verification email sent to {user.email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send verification email to {user.email}: {e}")
        return False


def send_password_reset_email(user):
    """Send password reset email to user"""
    try:
        frontend_url = getattr(settings, 'FRONTEND_URL', 'https://103.48.42.95')
        reset_url = (
            f"{frontend_url}/reset-password?"
            f"email={user.email}&token={user.password_reset_token}"
        )

        subject = "Reset Your Password - MOSPI"

        context = {
            "user": user,
            "reset_url": reset_url,
            "site_name": "MOSPI",
        }

        try:
            html_message = render_to_string("emails/password_reset_email.html", context)
            plain_message = strip_tags(html_message)
        except Exception:
            plain_message = f"""
Hello {user.first_name or user.username},

You requested a password reset for your MOSPI account.

Click the link below to reset your password (valid for 1 hour):

{reset_url}

If you did not request this, please ignore this email. Your password will remain unchanged.

Best regards,
The MOSPI Team
"""
            html_message = None

        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=False,
        )

        logger.info(f"Password reset email sent to {user.email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send password reset email to {user.email}: {e}")
        return False


def send_welcome_email(user):
    """Send welcome email after successful verification"""
    try:
        subject = "Welcome to MOSPI!"

        context = {
            "user": user,
            "site_name": "MOSPI",
        }

        try:
            html_message = render_to_string("emails/welcome_email.html", context)
            plain_message = strip_tags(html_message)
        except Exception:
            # Fallback to plain text
            plain_message = f"""
Hello {user.first_name or user.username},

Welcome to MOSPI! Your account has been successfully verified.

You can now log in and start using our platform.

Best regards,
The MOSPI Team
"""
            html_message = None

        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=False,
        )

        logger.info(f"Welcome email sent to {user.email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send welcome email to {user.email}: {e}")
        return False
