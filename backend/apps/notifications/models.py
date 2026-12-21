from django.conf import settings
from django.db import models


class Notification(models.Model):
    """In-app and optional FCM push notifications for users."""

    TYPE_CHOICES = (
        ('request_received', 'Request Received'),
        ('request_approved', 'Request Approved'),
        ('request_rejected', 'Request Rejected'),
        ('pickup_completed', 'Pickup Completed'),
        ('verification_update', 'Verification Update'),
        ('complaint_update', 'Complaint Update'),
        ('enquiry_message', 'Enquiry Message'),
        ('delivery_available', 'Delivery Available'),
        ('delivery_update', 'Delivery Update'),
        ('system', 'System'),
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=30, choices=TYPE_CHOICES, default='system', db_index=True
    )
    related_request = models.ForeignKey(
        'requests.FoodRequest',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
    )
    related_listing = models.ForeignKey(
        'donations.FoodListing',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
    )
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=['user', 'is_read', 'created_at']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.email}: {self.title}'
