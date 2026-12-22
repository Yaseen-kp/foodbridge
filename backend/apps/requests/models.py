from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class FoodRequest(models.Model):
    """Recipient request to collect a quantity from a FoodListing."""

    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_COMPLETED = 'completed'
    STATUS_CANCELLED = 'cancelled'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_COMPLETED, 'Completed'),
        (STATUS_CANCELLED, 'Cancelled'),
    )

    FULFILLMENT_SELF_PICKUP = 'self_pickup'
    FULFILLMENT_DELIVERY = 'delivery'
    FULFILLMENT_CHOICES = (
        (FULFILLMENT_SELF_PICKUP, 'Self Pickup'),
        (FULFILLMENT_DELIVERY, 'Volunteer Delivery'),
    )

    DELIVERY_NONE = 'none'
    DELIVERY_AWAITING_VOLUNTEER = 'awaiting_volunteer'
    DELIVERY_ACCEPTED = 'accepted'
    DELIVERY_PICKED_UP = 'picked_up'
    DELIVERY_DELIVERED = 'delivered'
    DELIVERY_STATUS_CHOICES = (
        (DELIVERY_NONE, 'Self Pickup'),
        (DELIVERY_AWAITING_VOLUNTEER, 'Awaiting Volunteer'),
        (DELIVERY_ACCEPTED, 'Volunteer Accepted'),
        (DELIVERY_PICKED_UP, 'Received by Volunteer'),
        (DELIVERY_DELIVERED, 'Delivered'),
    )

    listing = models.ForeignKey(
        'donations.FoodListing',
        on_delete=models.CASCADE,
        related_name='requests',
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='food_requests',
    )
    volunteer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='volunteer_deliveries',
    )
    requested_quantity = models.PositiveIntegerField()
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True
    )
    fulfillment_type = models.CharField(
        max_length=20,
        choices=FULFILLMENT_CHOICES,
        default=FULFILLMENT_SELF_PICKUP,
        db_index=True,
    )
    delivery_status = models.CharField(
        max_length=25,
        choices=DELIVERY_STATUS_CHOICES,
        default=DELIVERY_NONE,
        db_index=True,
    )
    delivery_address = models.TextField(blank=True, null=True)
    delivery_latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    delivery_longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    volunteer_note = models.TextField(blank=True, null=True)
    message = models.TextField(blank=True)
    donor_note = models.TextField(blank=True)
    pickup_code = models.CharField(max_length=12, blank=True)
    admin_recommended = models.BooleanField(default=False, db_index=True)
    recipient_confirmed = models.BooleanField(default=False, db_index=True)
    recipient_confirmed_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    volunteer_accepted_at = models.DateTimeField(null=True, blank=True)
    picked_up_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['listing', 'status']),
            models.Index(fields=['recipient', 'status']),
        ]
        ordering = ['-created_at']

    def clean(self):
        if self.requested_quantity is not None and self.requested_quantity < 1:
            raise ValidationError('Requested quantity must be at least 1.')

    def __str__(self):
        return f'{self.recipient.email} -> {self.listing.title} ({self.requested_quantity} {self.listing.unit}) [{self.status}]'


class EnquiryThread(models.Model):
    """Direct donor-recipient enquiry conversation tied to a food listing."""

    listing = models.ForeignKey(
        'donations.FoodListing',
        on_delete=models.CASCADE,
        related_name='enquiry_threads',
    )
    donor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='donor_enquiry_threads',
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='recipient_enquiry_threads',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        unique_together = ('listing', 'donor', 'recipient')
        ordering = ['-updated_at']

    def __str__(self):
        return f'Enquiry on {self.listing.title}: {self.recipient.email} <-> {self.donor.email}'


class EnquiryMessage(models.Model):
    """Individual chat message within an EnquiryThread."""

    thread = models.ForeignKey(
        EnquiryThread,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_enquiry_messages',
    )
    body = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f'{self.sender.email}: {self.body[:40]}'
