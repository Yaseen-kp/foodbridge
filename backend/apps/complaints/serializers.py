from rest_framework import serializers
from .models import Complaint, ComplaintResponse


class ComplaintResponseSerializer(serializers.ModelSerializer):
    responder_email = serializers.EmailField(source='responder.email', read_only=True)
    responder_role = serializers.CharField(source='responder.role', read_only=True)
    responder_name = serializers.SerializerMethodField()

    class Meta:
        model = ComplaintResponse
        fields = [
            'id',
            'complaint',
            'responder',
            'responder_email',
            'responder_role',
            'responder_name',
            'message',
            'created_at',
        ]
        read_only_fields = ['id', 'complaint', 'responder', 'created_at']

    def get_responder_name(self, obj):
        profile = getattr(obj.responder, 'profile', None)
        return (profile.full_name if profile else '') or obj.responder.username


class ComplaintSerializer(serializers.ModelSerializer):
    reporter_email = serializers.EmailField(source='reporter.email', read_only=True)
    reporter_role = serializers.CharField(source='reporter.role', read_only=True)
    reporter_name = serializers.SerializerMethodField()
    reported_user_email = serializers.EmailField(
        source='reported_user.email', read_only=True, default=None
    )
    listing_title = serializers.CharField(
        source='related_listing.title', read_only=True, default=None
    )
    responses = ComplaintResponseSerializer(many=True, read_only=True)

    class Meta:
        model = Complaint
        fields = [
            'id',
            'reporter',
            'reporter_email',
            'reporter_role',
            'reporter_name',
            'reported_user',
            'reported_user_email',
            'related_listing',
            'listing_title',
            'related_request',
            'subject',
            'category',
            'description',
            'status',
            'responses',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'reporter', 'status', 'created_at', 'updated_at']

    def get_reporter_name(self, obj):
        profile = getattr(obj.reporter, 'profile', None)
        return (profile.organization_name or profile.full_name) if profile else obj.reporter.username
