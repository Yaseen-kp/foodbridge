from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class FoodListing(models.Model):
    """Surplus food listing published by a donor."""

    DIETARY_CHOICES = (
        ('veg', 'Vegetarian'),
        ('non_veg', 'Non-Vegetarian'),
    )

    CATEGORY_CHOICES = (
        ('cooked_meals', 'Cooked Meals'),
        ('bakery', 'Bakery & Bread'),
        ('produce', 'Fruits & Vegetables'),
        ('packaged', 'Packaged Food'),
        ('beverages', 'Beverages'),
        ('dairy', 'Dairy & Desserts'),
        ('other', 'Other'),
    )

    UNIT_CHOICES = (
        ('meals', 'Meals'),
        ('kg', 'Kilograms (kg)'),
        ('packs', 'Packs'),
        ('boxes', 'Boxes'),
        ('liters', 'Liters'),
    )

    STATUS_AVAILABLE = 'available'
    STATUS_PARTIALLY_CLAIMED = 'partially_claimed'
    STATUS_CLAIMED = 'claimed'
    STATUS_EXPIRED = 'expired'
    STATUS_CANCELLED = 'cancelled'

    STATUS_CHOICES = (
        (STATUS_AVAILABLE, 'Available'),
        (STATUS_PARTIALLY_CLAIMED, 'Partially Claimed'),
        (STATUS_CLAIMED, 'Claimed'),
        (STATUS_EXPIRED, 'Expired'),
        (STATUS_CANCELLED, 'Cancelled'),
    )

    donor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='food_listings',
    )
    title = models.CharField(max_length=200, db_index=True)
    description = models.TextField()
    dietary_type = models.CharField(
        max_length=15, choices=DIETARY_CHOICES, default='veg', db_index=True
    )
    category = models.CharField(
        max_length=30, choices=CATEGORY_CHOICES, default='cooked_meals', db_index=True
    )
    total_quantity = models.PositiveIntegerField()
    available_quantity = models.PositiveIntegerField(db_index=True)
    unit = models.CharField(max_length=20, choices=UNIT_CHOICES, default='meals')
    prepared_at = models.DateTimeField()
    expires_at = models.DateTimeField(db_index=True)
    pickup_address = models.TextField()
    city = models.CharField(max_length=100, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, db_index=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, db_index=True)
    pickup_instructions = models.TextField(blank=True)
    status = models.CharField(
        max_length=25, choices=STATUS_CHOICES, default=STATUS_AVAILABLE, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['status', 'expires_at']),
            models.Index(fields=['latitude', 'longitude']),
            models.Index(fields=['dietary_type', 'category']),
        ]
        ordering = ['-created_at']

    def clean(self):
        if self.expires_at and self.prepared_at and self.expires_at <= self.prepared_at:
            raise ValidationError('Expiry time must be after preparation time.')
        if self.total_quantity is not None and self.total_quantity < 1:
            raise ValidationError('Total quantity must be at least 1.')
        if (
            self.available_quantity is not None
            and self.total_quantity is not None
            and self.available_quantity > self.total_quantity
        ):
            raise ValidationError('Available quantity cannot exceed total quantity.')
        if self.latitude is not None and not (-90 <= float(self.latitude) <= 90):
            raise ValidationError('Latitude must be between -90 and 90.')
        if self.longitude is not None and not (-180 <= float(self.longitude) <= 180):
            raise ValidationError('Longitude must be between -180 and 180.')

    @property
    def is_expired(self):
        return timezone.now() >= self.expires_at

    def refresh_status(self, save=True):
        """Synchronize listing status from expiry time and remaining quantity."""
        if self.status == self.STATUS_CANCELLED:
            return self.status
        if self.is_expired:
            new_status = self.STATUS_EXPIRED
        elif self.available_quantity == 0:
            new_status = self.STATUS_CLAIMED
        elif self.available_quantity < self.total_quantity:
            new_status = self.STATUS_PARTIALLY_CLAIMED
        else:
            new_status = self.STATUS_AVAILABLE

        if new_status != self.status:
            self.status = new_status
            if save:
                self.save(update_fields=['status', 'updated_at'])
        return self.status

    def __str__(self):
        return f'{self.title} ({self.available_quantity}/{self.total_quantity} {self.unit})'


class FoodImage(models.Model):
    """Multiple images associated with a food listing (Cloudinary or local fallback)."""

    listing = models.ForeignKey(FoodListing, on_delete=models.CASCADE, related_name='images')
    image_url = models.URLField(max_length=500, blank=True)
    image_file = models.ImageField(upload_to='food_images/', null=True, blank=True)
    cloudinary_public_id = models.CharField(max_length=255, blank=True)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_primary', 'id']

    def __str__(self):
        return f'Image for {self.listing.title}'
