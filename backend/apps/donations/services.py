import math
import logging
from django.conf import settings
from django.utils import timezone

from .models import FoodListing

logger = logging.getLogger(__name__)


def haversine_km(lat1, lon1, lat2, lon2):
    """Calculate distance in kilometers between two GPS coordinates."""
    r = 6371.0
    phi1 = math.radians(float(lat1))
    phi2 = math.radians(float(lat2))
    dphi = math.radians(float(lat2) - float(lat1))
    dlambda = math.radians(float(lon2) - float(lon1))

    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 2)


def expire_stale_listings():
    """Mark any past-expiry active listings as expired."""
    now = timezone.now()
    FoodListing.objects.filter(
        expires_at__lte=now,
        status__in=[FoodListing.STATUS_AVAILABLE, FoodListing.STATUS_PARTIALLY_CLAIMED],
    ).update(status=FoodListing.STATUS_EXPIRED, updated_at=now)


def cloudinary_configured():
    return bool(
        getattr(settings, 'CLOUDINARY_CLOUD_NAME', '')
        and getattr(settings, 'CLOUDINARY_API_KEY', '')
        and getattr(settings, 'CLOUDINARY_API_SECRET', '')
    )


def upload_food_image_to_cloudinary(file_obj):
    """Upload image to Cloudinary if credentials exist; returns (url, public_id) or (None, '')."""
    if not cloudinary_configured():
        return None, ''
    try:
        import cloudinary
        import cloudinary.uploader

        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True,
        )
        result = cloudinary.uploader.upload(
            file_obj,
            folder='food_bridge/listings',
            resource_type='image',
        )
        return result.get('secure_url'), result.get('public_id', '')
    except Exception as exc:
        logger.warning('Cloudinary upload failed, falling back to local media: %s', exc)
        return None, ''
