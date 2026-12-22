from django.contrib.auth import authenticate
from django.db import transaction
from django.db.models import Avg, Count
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import OrganizationVerification, User, UserProfile


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = [
            'full_name',
            'organization_name',
            'entity_type',
            'address',
            'city',
            'latitude',
            'longitude',
            'bio',
            'people_count',
            'dietary_preference',
            'urgency_level',
            'avatar_url',
            'fcm_token',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    latest_verification_status = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()
    total_ratings = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'username',
            'role',
            'phone',
            'is_verified',
            'is_active',
            'created_at',
            'profile',
            'latest_verification_status',
            'average_rating',
            'total_ratings',
        ]
        read_only_fields = ['id', 'email', 'role', 'is_verified', 'is_active', 'created_at']

    def get_latest_verification_status(self, obj):
        latest = obj.verifications.order_by('-created_at').first()
        return latest.status if latest else None

    def get_average_rating(self, obj):
        if obj.role != 'donor':
            return None
        agg = obj.received_feedback.aggregate(avg=Avg('rating'))
        return round(agg['avg'], 2) if agg['avg'] is not None else None

    def get_total_ratings(self, obj):
        if obj.role != 'donor':
            return 0
        return obj.received_feedback.aggregate(cnt=Count('id'))['cnt'] or 0


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, min_length=6, required=False)
    role = serializers.ChoiceField(choices=['donor', 'recipient', 'volunteer'])
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    full_name = serializers.CharField(max_length=150)
    organization_name = serializers.CharField(max_length=200, required=False, allow_blank=True)
    entity_type = serializers.ChoiceField(
        choices=[c[0] for c in UserProfile.ENTITY_TYPE_CHOICES],
        default='individual',
    )
    address = serializers.CharField(required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    people_count = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    dietary_preference = serializers.ChoiceField(
        choices=[c[0] for c in UserProfile.DIETARY_PREF_CHOICES],
        default='both',
        required=False,
    )
    urgency_level = serializers.ChoiceField(
        choices=[c[0] for c in UserProfile.URGENCY_LEVEL_CHOICES],
        default='medium',
        required=False,
    )

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate_role(self, value):
        if value not in ('donor', 'recipient', 'volunteer'):
            raise serializers.ValidationError(
                'Public registration is only permitted for donors, recipients, and volunteers.'
            )
        return value

    def validate(self, attrs):
        confirm = attrs.get('confirm_password')
        if confirm is not None and attrs['password'] != confirm:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        role = attrs['role']
        entity_type = attrs.get('entity_type', 'individual')
        donor_entities = {'individual', 'restaurant', 'caterer', 'event_organizer'}
        recipient_entities = {'individual', 'orphanage', 'hostel', 'ngo'}
        volunteer_entities = {'individual', 'ngo'}
        if role == 'donor' and entity_type not in donor_entities:
            raise serializers.ValidationError({'entity_type': 'Invalid entity type for a donor.'})
        if role == 'recipient' and entity_type not in recipient_entities:
            raise serializers.ValidationError({'entity_type': 'Invalid entity type for a recipient.'})
        if role == 'volunteer' and entity_type not in volunteer_entities:
            raise serializers.ValidationError({'entity_type': 'Invalid entity type for a volunteer.'})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop('confirm_password', None)
        full_name = validated_data.pop('full_name')
        organization_name = validated_data.pop('organization_name', '')
        entity_type = validated_data.pop('entity_type', 'individual')
        address = validated_data.pop('address', '')
        city = validated_data.pop('city', '')
        latitude = validated_data.pop('latitude', None)
        longitude = validated_data.pop('longitude', None)
        people_count = validated_data.pop('people_count', None)
        dietary_preference = validated_data.pop('dietary_preference', 'both')
        urgency_level = validated_data.pop('urgency_level', 'medium')
        phone = validated_data.pop('phone', '')
        username = validated_data.pop('username', '').strip()
        email = validated_data.pop('email')
        password = validated_data.pop('password')
        role = validated_data.pop('role')

        if username and User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError({'username': 'This username is already taken.'})

        user = User.objects.create_user(
            email=email,
            username=username or None,
            password=password,
            role=role,
            phone=phone,
            is_verified=(entity_type == 'individual'),
        )
        UserProfile.objects.create(
            user=user,
            full_name=full_name,
            organization_name=organization_name,
            entity_type=entity_type,
            address=address,
            city=city,
            latitude=latitude,
            longitude=longitude,
            people_count=people_count,
            dietary_preference=dietary_preference,
            urgency_level=urgency_level,
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = attrs.get('email', '').strip()
        password = attrs.get('password')

        lookup_email = identifier.lower()
        if '@' not in identifier:
            matched_user = User.objects.filter(username__iexact=identifier).first()
            if matched_user:
                lookup_email = matched_user.email

        user = authenticate(username=lookup_email, password=password)
        if not user:
            raise serializers.ValidationError('Invalid username/email or password.')
        if not user.is_active:
            raise serializers.ValidationError('This account has been deactivated. Contact support.')

        refresh = RefreshToken.for_user(user)
        return {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
        }


class ProfileUpdateSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    full_name = serializers.CharField(max_length=150, required=False)
    organization_name = serializers.CharField(max_length=200, required=False, allow_blank=True)
    entity_type = serializers.ChoiceField(
        choices=[c[0] for c in UserProfile.ENTITY_TYPE_CHOICES],
        required=False,
    )
    address = serializers.CharField(required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    bio = serializers.CharField(required=False, allow_blank=True)
    people_count = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    dietary_preference = serializers.ChoiceField(
        choices=[c[0] for c in UserProfile.DIETARY_PREF_CHOICES],
        required=False,
    )
    urgency_level = serializers.ChoiceField(
        choices=[c[0] for c in UserProfile.URGENCY_LEVEL_CHOICES],
        required=False,
    )
    avatar_url = serializers.URLField(max_length=500, required=False, allow_blank=True)
    fcm_token = serializers.CharField(max_length=255, required=False, allow_blank=True)

    def update(self, instance, validated_data):
        if 'phone' in validated_data:
            instance.phone = validated_data.pop('phone')
            instance.save(update_fields=['phone', 'updated_at'])

        profile, _ = UserProfile.objects.get_or_create(
            user=instance,
            defaults={'full_name': instance.username or instance.email.split('@')[0]},
        )
        for field, val in validated_data.items():
            setattr(profile, field, val)
        profile.save()
        return instance


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=6)

    def validate_current_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect.')
        return value


class OrganizationVerificationSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)
    reviewed_by_email = serializers.EmailField(source='reviewed_by.email', read_only=True)
    document_preview_url = serializers.SerializerMethodField()

    class Meta:
        model = OrganizationVerification
        fields = [
            'id',
            'user',
            'user_email',
            'user_role',
            'organization_name',
            'organization_type',
            'registration_number',
            'document_url',
            'document_file',
            'document_preview_url',
            'contact_person',
            'address',
            'status',
            'admin_notes',
            'reviewed_by',
            'reviewed_by_email',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'user',
            'status',
            'admin_notes',
            'reviewed_by',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]

    def get_document_preview_url(self, obj):
        if obj.document_url:
            return obj.document_url
        if obj.document_file:
            request = self.context.get('request')
            url = obj.document_file.url
            return request.build_absolute_uri(url) if request else url
        return ''
