from rest_framework import serializers
from .models import DonationFeedback


class DonationFeedbackSerializer(serializers.ModelSerializer):
    recipient_name = serializers.SerializerMethodField()
    donor_name = serializers.SerializerMethodField()
    listing_title = serializers.CharField(source='food_request.listing.title', read_only=True)
    quantity = serializers.IntegerField(source='food_request.requested_quantity', read_only=True)
    unit = serializers.CharField(source='food_request.listing.unit', read_only=True)

    class Meta:
        model = DonationFeedback
        fields = [
            'id',
            'food_request',
            'listing_title',
            'quantity',
            'unit',
            'donor',
            'donor_name',
            'recipient',
            'recipient_name',
            'rating',
            'food_quality_rating',
            'comment',
            'created_at',
        ]
        read_only_fields = ['id', 'donor', 'recipient', 'created_at']

    def get_recipient_name(self, obj):
        profile = getattr(obj.recipient, 'profile', None)
        return (profile.organization_name or profile.full_name) if profile else obj.recipient.username

    def get_donor_name(self, obj):
        profile = getattr(obj.donor, 'profile', None)
        return (profile.organization_name or profile.full_name) if profile else obj.donor.username
