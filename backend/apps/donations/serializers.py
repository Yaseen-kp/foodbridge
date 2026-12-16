from django.db.models import Avg, Count, Q
from django.utils import timezone
from rest_framework import serializers

from .models import FoodImage, FoodListing


class FoodImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = FoodImage
        fields = ['id', 'url', 'image_url', 'is_primary', 'created_at']

    def get_url(self, obj):
        if obj.image_url:
            return obj.image_url
        if obj.image_file:
            request = self.context.get('request')
            url = obj.image_file.url
            return request.build_absolute_uri(url) if request else url
        return ''


class FoodListingSerializer(serializers.ModelSerializer):
    images = FoodImageSerializer(many=True, read_only=True)
    donor_id = serializers.IntegerField(source='donor.id', read_only=True)
    donor_name = serializers.SerializerMethodField()
    donor_organization = serializers.SerializerMethodField()
    donor_entity_type = serializers.SerializerMethodField()
    donor_verified = serializers.BooleanField(source='donor.is_verified', read_only=True)
    donor_phone = serializers.CharField(source='donor.phone', read_only=True)
    donor_rating = serializers.SerializerMethodField()
    donor_rating_count = serializers.SerializerMethodField()
    is_expired = serializers.BooleanField(read_only=True)
    time_remaining_seconds = serializers.SerializerMethodField()
    pending_requests_count = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()

    class Meta:
        model = FoodListing
        fields = [
            'id',
            'donor_id',
            'donor_name',
            'donor_organization',
            'donor_entity_type',
            'donor_verified',
            'donor_phone',
            'donor_rating',
            'donor_rating_count',
            'title',
            'description',
            'dietary_type',
            'category',
            'total_quantity',
            'available_quantity',
            'unit',
            'prepared_at',
            'expires_at',
            'pickup_address',
            'city',
            'latitude',
            'longitude',
            'pickup_instructions',
            'status',
            'is_expired',
            'time_remaining_seconds',
            'pending_requests_count',
            'distance_km',
            'images',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'available_quantity',
            'status',
            'created_at',
            'updated_at',
        ]

    def get_donor_name(self, obj):
        profile = getattr(obj.donor, 'profile', None)
        return (profile.full_name if profile else '') or obj.donor.username

    def get_donor_organization(self, obj):
        profile = getattr(obj.donor, 'profile', None)
        return profile.organization_name if profile else ''

    def get_donor_entity_type(self, obj):
        profile = getattr(obj.donor, 'profile', None)
        return profile.entity_type if profile else 'individual'

    def get_donor_rating(self, obj):
        agg = obj.donor.received_feedback.aggregate(avg=Avg('rating'))
        return round(agg['avg'], 2) if agg['avg'] is not None else None

    def get_donor_rating_count(self, obj):
        return obj.donor.received_feedback.aggregate(cnt=Count('id'))['cnt'] or 0

    def get_time_remaining_seconds(self, obj):
        diff = (obj.expires_at - timezone.now()).total_seconds()
        return max(0, int(diff))

    def get_pending_requests_count(self, obj):
        return obj.requests.filter(status='pending').count()

    def get_distance_km(self, obj):
        return getattr(obj, '_distance_km', None)

    def validate(self, attrs):
        prepared_at = attrs.get('prepared_at', getattr(self.instance, 'prepared_at', None))
        expires_at = attrs.get('expires_at', getattr(self.instance, 'expires_at', None))
        total_quantity = attrs.get('total_quantity', getattr(self.instance, 'total_quantity', None))
        latitude = attrs.get('latitude', getattr(self.instance, 'latitude', None))
        longitude = attrs.get('longitude', getattr(self.instance, 'longitude', None))

        if prepared_at and expires_at and expires_at <= prepared_at:
            raise serializers.ValidationError({'expires_at': 'Expiry time must be after preparation time.'})
        if self.instance is None and expires_at and expires_at <= timezone.now():
            raise serializers.ValidationError({'expires_at': 'Expiry time must be in the future.'})
        if total_quantity is not None and total_quantity < 1:
            raise serializers.ValidationError({'total_quantity': 'Quantity must be at least 1.'})
        if latitude is not None and not (-90 <= float(latitude) <= 90):
            raise serializers.ValidationError({'latitude': 'Latitude must be between -90 and 90.'})
        if longitude is not None and not (-180 <= float(longitude) <= 180):
            raise serializers.ValidationError({'longitude': 'Longitude must be between -180 and 180.'})

        if self.instance is not None and 'total_quantity' in attrs:
            claimed = self.instance.total_quantity - self.instance.available_quantity
            if attrs['total_quantity'] < claimed:
                raise serializers.ValidationError(
                    {
                        'total_quantity': f'Cannot reduce total quantity below already claimed amount ({claimed}).'
                    }
                )
        return attrs

    def create(self, validated_data):
        validated_data['available_quantity'] = validated_data['total_quantity']
        listing = super().create(validated_data)
        listing.refresh_status(save=True)
        return listing

    def update(self, instance, validated_data):
        old_total = instance.total_quantity
        listing = super().update(instance, validated_data)
        if 'total_quantity' in validated_data:
            claimed = old_total - instance.available_quantity
            listing.available_quantity = max(0, listing.total_quantity - claimed)
            listing.save(update_fields=['available_quantity'])
        listing.refresh_status(save=True)
        return listing
