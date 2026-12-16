from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class DonationFeedback(models.Model):
    """Ratings and feedback submitted by recipients after completed food collection."""

    food_request = models.OneToOneField(
        'requests.FoodRequest',
        on_delete=models.CASCADE,
        related_name='feedback',
    )
    donor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_feedback',
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='given_feedback',
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    food_quality_rating = models.PositiveSmallIntegerField(
        default=5, validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Rating {self.rating}/5 by {self.recipient.email} for {self.donor.email}'
