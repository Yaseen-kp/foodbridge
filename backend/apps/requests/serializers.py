from rest_framework import serializers
from .models import EnquiryMessage, EnquiryThread, FoodRequest


class FoodRequestCreateSerializer(serializers.Serializer):
    listing_id = serializers.IntegerField()
    requested_quantity = serializers.IntegerField(min_value=1)
    message = serializers.CharField(required=False, allow_blank=True, default='')
    fulfillment_type = serializers.ChoiceField(
        choices=[FoodRequest.FULFILLMENT_SELF_PICKUP, FoodRequest.FULFILLMENT_DELIVERY],
        default=FoodRequest.FULFILLMENT_SELF_PICKUP,
    )
    delivery_address = serializers.CharField(required=False, allow_blank=True, default='')
    delivery_latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    delivery_longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )


class FoodRequestSerializer(serializers.ModelSerializer):
    listing_title = serializers.CharField(source='listing.title', read_only=True)
    listing_unit = serializers.CharField(source='listing.unit', read_only=True)
    listing_dietary_type = serializers.CharField(source='listing.dietary_type', read_only=True)
    listing_category = serializers.CharField(source='listing.category', read_only=True)
    listing_available_quantity = serializers.IntegerField(
        source='listing.available_quantity', read_only=True
    )
    listing_expires_at = serializers.DateTimeField(source='listing.expires_at', read_only=True)
    pickup_address = serializers.CharField(source='listing.pickup_address', read_only=True)
    pickup_instructions = serializers.CharField(source='listing.pickup_instructions', read_only=True)
    latitude = serializers.DecimalField(
        source='listing.latitude', max_digits=9, decimal_places=6, read_only=True
    )
    longitude = serializers.DecimalField(
        source='listing.longitude', max_digits=9, decimal_places=6, read_only=True
    )
    listing_image = serializers.SerializerMethodField()

    donor_id = serializers.IntegerField(source='listing.donor_id', read_only=True)
    donor_name = serializers.SerializerMethodField()
    donor_phone = serializers.CharField(source='listing.donor.phone', read_only=True)

    recipient_name = serializers.SerializerMethodField()
    recipient_email = serializers.EmailField(source='recipient.email', read_only=True)
    recipient_phone = serializers.CharField(source='recipient.phone', read_only=True)
    recipient_entity_type = serializers.SerializerMethodField()
    recipient_verified = serializers.BooleanField(source='recipient.is_verified', read_only=True)
    volunteer_name = serializers.SerializerMethodField()
    volunteer_phone = serializers.CharField(
        source='volunteer.phone', read_only=True, default=''
    )

    has_feedback = serializers.SerializerMethodField()
    feedback_rating = serializers.SerializerMethodField()

    class Meta:
        model = FoodRequest
        fields = [
            'id',
            'listing',
            'listing_title',
            'listing_unit',
            'listing_dietary_type',
            'listing_category',
            'listing_available_quantity',
            'listing_expires_at',
            'listing_image',
            'pickup_address',
            'pickup_instructions',
            'latitude',
            'longitude',
            'donor_id',
            'donor_name',
            'donor_phone',
            'recipient',
            'recipient_name',
            'recipient_email',
            'recipient_phone',
            'recipient_entity_type',
            'recipient_verified',
            'volunteer',
            'volunteer_name',
            'volunteer_phone',
            'requested_quantity',
            'status',
            'fulfillment_type',
            'delivery_status',
            'delivery_address',
            'delivery_latitude',
            'delivery_longitude',
            'volunteer_note',
            'message',
            'donor_note',
            'pickup_code',
            'admin_recommended',
            'recipient_confirmed',
            'recipient_confirmed_at',
            'approved_at',
            'volunteer_accepted_at',
            'picked_up_at',
            'delivered_at',
            'completed_at',
            'has_feedback',
            'feedback_rating',
            'created_at',
            'updated_at',
        ]

    def get_listing_image(self, obj):
        img = obj.listing.images.first()
        if not img:
            return ''
        if img.image_url:
            return img.image_url
        if img.image_file:
            request = self.context.get('request')
            return request.build_absolute_uri(img.image_file.url) if request else img.image_file.url
        return ''

    def get_donor_name(self, obj):
        profile = getattr(obj.listing.donor, 'profile', None)
        return (
            (profile.organization_name or profile.full_name)
            if profile
            else obj.listing.donor.username
        )

    def get_recipient_name(self, obj):
        profile = getattr(obj.recipient, 'profile', None)
        return (profile.organization_name or profile.full_name) if profile else obj.recipient.username

    def get_recipient_entity_type(self, obj):
        profile = getattr(obj.recipient, 'profile', None)
        return profile.entity_type if profile else 'individual'

    def get_volunteer_name(self, obj):
        if not obj.volunteer:
            return ''
        return _display_name(obj.volunteer)

    def get_has_feedback(self, obj):
        return hasattr(obj, 'feedback')

    def get_feedback_rating(self, obj):
        return obj.feedback.rating if hasattr(obj, 'feedback') else None


def _display_name(user):
    profile = getattr(user, 'profile', None)
    if profile:
        return profile.organization_name or profile.full_name or user.username
    return user.username


class EnquiryMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.SerializerMethodField()
    sender_role = serializers.CharField(source='sender.role', read_only=True)
    is_mine = serializers.SerializerMethodField()

    class Meta:
        model = EnquiryMessage
        fields = [
            'id',
            'thread',
            'sender',
            'sender_name',
            'sender_role',
            'is_mine',
            'body',
            'is_read',
            'created_at',
        ]
        read_only_fields = ['id', 'thread', 'sender', 'is_read', 'created_at']

    def get_sender_name(self, obj):
        return _display_name(obj.sender)

    def get_is_mine(self, obj):
        request = self.context.get('request')
        return bool(request and request.user.is_authenticated and obj.sender_id == request.user.id)


class EnquiryThreadSerializer(serializers.ModelSerializer):
    listing_title = serializers.CharField(source='listing.title', read_only=True)
    listing_status = serializers.CharField(source='listing.status', read_only=True)
    listing_available_quantity = serializers.IntegerField(
        source='listing.available_quantity', read_only=True
    )
    listing_unit = serializers.CharField(source='listing.unit', read_only=True)
    donor_name = serializers.SerializerMethodField()
    recipient_name = serializers.SerializerMethodField()
    other_party_name = serializers.SerializerMethodField()
    other_party_role = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = EnquiryThread
        fields = [
            'id',
            'listing',
            'listing_title',
            'listing_status',
            'listing_available_quantity',
            'listing_unit',
            'donor',
            'donor_name',
            'recipient',
            'recipient_name',
            'other_party_name',
            'other_party_role',
            'last_message',
            'unread_count',
            'created_at',
            'updated_at',
        ]

    def get_donor_name(self, obj):
        return _display_name(obj.donor)

    def get_recipient_name(self, obj):
        return _display_name(obj.recipient)

    def get_other_party_name(self, obj):
        request = self.context.get('request')
        if request and request.user.id == obj.donor_id:
            return _display_name(obj.recipient)
        return _display_name(obj.donor)

    def get_other_party_role(self, obj):
        request = self.context.get('request')
        if request and request.user.id == obj.donor_id:
            return obj.recipient.role
        return obj.donor.role

    def get_last_message(self, obj):
        last = obj.messages.order_by('-created_at').first()
        if not last:
            return None
        return {
            'id': last.id,
            'body': last.body,
            'sender_id': last.sender_id,
            'created_at': last.created_at,
        }

    def get_unread_count(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return 0
        return obj.messages.filter(is_read=False).exclude(sender=request.user).count()


class EnquiryThreadDetailSerializer(EnquiryThreadSerializer):
    messages = EnquiryMessageSerializer(many=True, read_only=True)

    class Meta(EnquiryThreadSerializer.Meta):
        fields = EnquiryThreadSerializer.Meta.fields + ['messages']
