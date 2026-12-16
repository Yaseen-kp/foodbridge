import os
import logging
from django.conf import settings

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
