import os
import logging
import requests as http_requests
from django.conf import settings
from django.core.mail import send_mail

from .models import Notification

logger = logging.getLogger(__name__)
_firebase_initialized = False


def _get_firebase_app():
    global _firebase_initialized
    cred_path = getattr(settings, 'FIREBASE_CREDENTIALS_PATH', '')
    if not cred_path or not os.path.exists(cred_path):
        return None
    try:
        import firebase_admin
        from firebase_admin import credentials

        if not _firebase_initialized and not firebase_admin._apps:
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred)
            _firebase_initialized = True
        return firebase_admin.get_app()
    except Exception as exc:
        logger.warning('Firebase initialization skipped: %s', exc)
        return None


def send_fcm_push(user, title, body, data=None):
    """Send optional Firebase Cloud Messaging push if user has an FCM token."""
    profile = getattr(user, 'profile', None)
    token = getattr(profile, 'fcm_token', '') if profile else ''
    if not token:
        return False
    app = _get_firebase_app()
    if not app:
        return False
    try:
        from firebase_admin import messaging

        msg = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data={str(k): str(v) for k, v in (data or {}).items()},
            token=token,
        )
        messaging.send(msg)
        return True
    except Exception as exc:
        logger.warning('FCM push failed for user %s: %s', user.id, exc)
        return False


def create_notification(
    user,
    title,
    message,
    notification_type='system',
    related_request=None,
    related_listing=None,
):
    notification = Notification.objects.create(
        user=user,
        title=title,
        message=message,
        notification_type=notification_type,
        related_request=related_request,
        related_listing=related_listing,
    )
    send_fcm_push(
        user,
        title,
        message,
        data={'type': notification_type, 'notification_id': notification.id},
    )
    return notification


def send_email_notification(recipient_email, subject, body):
    """Send email via Django Email API (SMTP or console backend fallback)."""
    if not recipient_email:
        return False
    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'Food Bridge <noreply@foodbridge.org>'),
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        return True
    except Exception as exc:
        logger.warning('Email notification failed for %s: %s', recipient_email, exc)
        return False


def send_sms_notification(phone_number, body):
    """Dispatch SMS via configured webhook or Twilio REST API, with safe logging fallback."""
    if not phone_number:
        return False
    webhook_url = getattr(settings, 'SMS_WEBHOOK_URL', '')
    twilio_sid = getattr(settings, 'TWILIO_ACCOUNT_SID', '')
    twilio_token = getattr(settings, 'TWILIO_AUTH_TOKEN', '')
    twilio_from = getattr(settings, 'TWILIO_FROM_NUMBER', '')

    try:
        if webhook_url:
            resp = http_requests.post(
                webhook_url,
                json={'to': phone_number, 'message': body},
                timeout=5,
            )
            return 200 <= resp.status_code < 300

        if twilio_sid and twilio_token and twilio_from:
            resp = http_requests.post(
                f'https://api.twilio.com/2010-04-01/Accounts/{twilio_sid}/Messages.json',
                data={'From': twilio_from, 'To': phone_number, 'Body': body},
                auth=(twilio_sid, twilio_token),
                timeout=5,
            )
            return 200 <= resp.status_code < 300

        logger.info('SMS dispatch simulated (no gateway configured) to %s: %s', phone_number, body)
        return True
    except Exception as exc:
        logger.warning('SMS notification failed for %s: %s', phone_number, exc)
        return False


def dispatch_match_approval_notifications(food_request, listing, extra_note=''):
    """Notify recipient across In-App, Django Email, and SMS API after match approval."""
    recipient = food_request.recipient
    deadline_str = listing.expires_at.strftime('%Y-%m-%d %H:%M UTC') if listing.expires_at else 'Before expiry'
    pickup_info = (
        f'Food: {listing.title} ({food_request.requested_quantity} {listing.unit}, '
        f'{listing.get_dietary_type_display()}).\n'
        f'Pickup Code: {food_request.pickup_code}\n'
        f'Pickup Location: {listing.pickup_address}\n'
        f'Pickup Deadline: {deadline_str}\n'
        f'Fulfillment: {food_request.get_fulfillment_type_display()}\n'
        + (f'Note: {extra_note}\n' if extra_note else '')
        + 'Please log in to your Food Bridge Recipient Dashboard to confirm this request.'
    )

    notification = create_notification(
        user=recipient,
        title=f'Matched Food Approved: {listing.title}',
        message=pickup_info.replace('\n', ' | '),
        notification_type='request_approved',
        related_request=food_request,
        related_listing=listing,
    )

    email_sent = send_email_notification(
        recipient_email=recipient.email,
        subject=f'[Food Bridge] Match Approved: {listing.title} (Code {food_request.pickup_code})',
        body=pickup_info,
    )
    sms_sent = send_sms_notification(
        phone_number=recipient.phone,
        body=(
            f'Food Bridge: {food_request.requested_quantity} {listing.unit} "{listing.title}" '
            f'approved! Code: {food_request.pickup_code}. Pickup: {listing.pickup_address} '
            f'before {deadline_str}. Confirm in app.'
        ),
    )

    return {
        'in_app': bool(notification.id),
        'email_sent': email_sent,
        'sms_dispatched': sms_sent,
    }
