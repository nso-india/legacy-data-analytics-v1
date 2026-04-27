"""
Custom email backend for MOSPI SMTP API
"""
import requests
import logging
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend
from django.core.mail import EmailMessage

logger = logging.getLogger(__name__)


class MOSPISMTPBackend(BaseEmailBackend):
    """
    Custom email backend that uses MOSPI SMTP API instead of standard SMTP
    """
    
    def send_messages(self, email_messages):
        """
        Send one or more EmailMessage objects and return the number of email
        messages sent.
        """
        if not email_messages:
            return 0
        
        num_sent = 0
        api_url = getattr(settings, 'MOSPI_SMTP_API_URL', None)
        auth_key = getattr(settings, 'MOSPI_SMTP_AUTH_KEY', None)
        
        if not api_url or not auth_key:
            logger.error("MOSPI SMTP API URL or AUTH KEY not configured")
            return 0
        
        for message in email_messages:
            try:
                sent = self._send(message, api_url, auth_key)
                if sent:
                    num_sent += 1
            except Exception as e:
                logger.error(f"Failed to send email to {message.to}: {e}")
                if not self.fail_silently:
                    raise
        
        return num_sent
    
    def _send(self, message, api_url, auth_key):
        """
        Send a single email message using MOSPI SMTP API
        """
        try:
            # Prepare recipient list
            to_emails = message.to if isinstance(message.to, list) else [message.to]
            
            # Prepare email body - check for HTML content
            body = message.body
            if hasattr(message, 'alternatives') and message.alternatives:
                for content, mimetype in message.alternatives:
                    if mimetype == 'text/html':
                        body = content
                        break
            
            # Prepare data for MOSPI API - must match their expected format
            data = {
                "emailData": {
                    "from": message.from_email or settings.DEFAULT_FROM_EMAIL,
                    "to": to_emails,
                    "subject": message.subject,
                    "body": body
                }
            }
            
            # Set up headers - note: 'auth-key' with hyphen, not underscore
            headers = {
                'auth-key': auth_key,
                'Content-Type': 'application/json'
            }
            
            # Send request to MOSPI SMTP API
            logger.info(f"Sending email to {', '.join(to_emails)} via MOSPI SMTP API")
            response = requests.post(
                api_url,
                json=data,
                headers=headers,
                timeout=30
            )
            
            if response.status_code == 200:
                logger.info(f"Email sent successfully to {', '.join(to_emails)}")
                return True
            else:
                logger.error(
                    f"MOSPI SMTP API returned status {response.status_code}: "
                    f"{response.text}"
                )
                return False
                
        except requests.exceptions.RequestException as e:
            logger.error(f"Network error sending email via MOSPI SMTP API: {e}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error sending email: {e}")
            return False
