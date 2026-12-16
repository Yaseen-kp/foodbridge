from django.conf import settings
from django.db import models


class Complaint(models.Model):
    """User complaints moderated by admins."""

    CATEGORY_CHOICES = (
        ('food_quality', 'Food Quality'),
        ('no_show', 'Pickup No-Show'),
        ('mismatch', 'Quantity/Description Mismatch'),
        ('behavior', 'Misconduct / Behavior'),
        ('platform', 'Platform Issue'),
        ('other', 'Other'),
    )

    STATUS_OPEN = 'open'
    STATUS_IN_REVIEW = 'in_review'
    STATUS_RESOLVED = 'resolved'
    STATUS_DISMISSED = 'dismissed'

    STATUS_CHOICES = (
        (STATUS_OPEN, 'Open'),
        (STATUS_IN_REVIEW, 'In Review'),
        (STATUS_RESOLVED, 'Resolved'),
        (STATUS_DISMISSED, 'Dismissed'),
    )

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='filed_complaints',
    )
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='complaints_against',
    )
    related_listing = models.ForeignKey(
        'donations.FoodListing',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='complaints',
    )
    related_request = models.ForeignKey(
        'requests.FoodRequest',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='complaints',
    )
    subject = models.CharField(max_length=200)
    category = models.CharField(
        max_length=30, choices=CATEGORY_CHOICES, default='other', db_index=True
    )
    description = models.TextField()
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=STATUS_OPEN, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['status', 'category']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'[{self.status}] {self.subject}'


class ComplaintResponse(models.Model):
    """Responses or resolution notes on a complaint."""

    complaint = models.ForeignKey(
        Complaint,
        on_delete=models.CASCADE,
        related_name='responses',
    )
    responder = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='complaint_responses',
    )
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f'Response by {self.responder.email} on #{self.complaint_id}'
