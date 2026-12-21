from django.db.models import Count, Sum
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import OrganizationVerification, User
from apps.accounts.permissions import IsAdminRole
from apps.complaints.models import Complaint
from apps.donations.models import FoodListing
from apps.donations.serializers import FoodListingSerializer
from apps.donations.services import expire_stale_listings
from apps.requests.models import FoodRequest
from apps.requests.serializers import FoodRequestSerializer
from .models import ContactMessage
from .serializers import ContactMessageSerializer


class PublicImpactStatsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        expire_stale_listings()
        completed_qs = FoodRequest.objects.filter(status=FoodRequest.STATUS_COMPLETED)
        approved_or_completed_qs = FoodRequest.objects.filter(
            status__in=[FoodRequest.STATUS_APPROVED, FoodRequest.STATUS_COMPLETED]
        )
        meals_redistributed = (
            completed_qs.aggregate(total=Sum('requested_quantity'))['total'] or 0
        )
        reserved_quantity = (
            approved_or_completed_qs.aggregate(total=Sum('requested_quantity'))['total'] or 0
        )
        active_listings = FoodListing.objects.filter(
            status__in=[FoodListing.STATUS_AVAILABLE, FoodListing.STATUS_PARTIALLY_CLAIMED],
            available_quantity__gt=0,
            expires_at__gt=timezone.now(),
        ).count()
        verified_organizations = User.objects.filter(
            is_verified=True,
            profile__entity_type__in=['orphanage', 'hostel', 'ngo', 'restaurant', 'caterer', 'event_organizer'],
        ).count()
        total_donors = User.objects.filter(role=User.ROLE_DONOR, is_active=True).count()
        total_recipients = User.objects.filter(role=User.ROLE_RECIPIENT, is_active=True).count()

        return Response(
            {
                'meals_redistributed': meals_redistributed,
                'reserved_quantity': reserved_quantity,
                'completed_donations': completed_qs.count(),
                'active_listings': active_listings,
                'verified_organizations': verified_organizations,
                'total_donors': total_donors,
                'total_recipients': total_recipients,
            }
        )


class ContactMessageCreateView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ContactMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contact = serializer.save()
        return Response(
            {
                'message': 'Thank you for reaching out. Our team has received your message.',
                'contact': ContactMessageSerializer(contact).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminOverviewView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        expire_stale_listings()
        users_by_role = dict(
            User.objects.values_list('role').annotate(count=Count('id'))
        )
        listings_by_status = dict(
            FoodListing.objects.values_list('status').annotate(count=Count('id'))
        )
        listings_by_category = list(
            FoodListing.objects.values('category').annotate(count=Count('id')).order_by('-count')
        )
        listings_by_dietary = dict(
            FoodListing.objects.values_list('dietary_type').annotate(count=Count('id'))
        )
        requests_by_status = dict(
            FoodRequest.objects.values_list('status').annotate(count=Count('id'))
        )

        total_quantity_listed = FoodListing.objects.aggregate(total=Sum('total_quantity'))['total'] or 0
        total_quantity_donated = (
            FoodRequest.objects.filter(status=FoodRequest.STATUS_COMPLETED).aggregate(
                total=Sum('requested_quantity')
            )['total']
            or 0
        )

        pending_verifications = OrganizationVerification.objects.filter(
            status=OrganizationVerification.STATUS_PENDING
        ).count()
        verified_recipients = User.objects.filter(
            role=User.ROLE_RECIPIENT, is_verified=True
        ).count()
        open_complaints = Complaint.objects.filter(
            status__in=[Complaint.STATUS_OPEN, Complaint.STATUS_IN_REVIEW]
        ).count()
        unresolved_contacts = ContactMessage.objects.filter(is_resolved=False).count()

        recent_listings = FoodListing.objects.select_related('donor', 'donor__profile').prefetch_related('images')[:6]
        recent_requests = FoodRequest.objects.select_related(
            'listing', 'listing__donor', 'listing__donor__profile', 'recipient', 'recipient__profile'
        ).prefetch_related('listing__images', 'feedback')[:6]

        return Response(
            {
                'users': {
                    'total': User.objects.count(),
                    'donors': users_by_role.get('donor', 0),
                    'recipients': users_by_role.get('recipient', 0),
                    'volunteers': users_by_role.get('volunteer', 0),
                    'admins': users_by_role.get('admin', 0),
                    'verified_recipients': verified_recipients,
                    'pending_verifications': pending_verifications,
                },
                'listings': {
                    'total': FoodListing.objects.count(),
                    'by_status': listings_by_status,
                    'by_category': listings_by_category,
                    'by_dietary': listings_by_dietary,
                    'total_quantity_listed': total_quantity_listed,
                },
                'requests': {
                    'total': FoodRequest.objects.count(),
                    'by_status': requests_by_status,
                    'total_quantity_donated': total_quantity_donated,
                },
                'moderation': {
                    'open_complaints': open_complaints,
                    'total_complaints': Complaint.objects.count(),
                    'unresolved_contacts': unresolved_contacts,
                },
                'recent_listings': FoodListingSerializer(
                    recent_listings, many=True, context={'request': request}
                ).data,
                'recent_requests': FoodRequestSerializer(
                    recent_requests, many=True, context={'request': request}
                ).data,
            }
        )


class AdminListingsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        expire_stale_listings()
        qs = FoodListing.objects.select_related('donor', 'donor__profile').prefetch_related('images')
        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(title__icontains=search) | qs.filter(donor__email__icontains=search)
        return Response(
            {'results': FoodListingSerializer(qs, many=True, context={'request': request}).data}
        )


class AdminRequestsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = FoodRequest.objects.select_related(
            'listing', 'listing__donor', 'listing__donor__profile', 'recipient', 'recipient__profile'
        ).prefetch_related('listing__images', 'feedback')
        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return Response(
            {'results': FoodRequestSerializer(qs, many=True, context={'request': request}).data}
        )


class AdminContactMessagesView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = ContactMessage.objects.all()
        return Response({'results': ContactMessageSerializer(qs, many=True).data})

    def patch(self, request, pk):
        try:
            msg = ContactMessage.objects.get(pk=pk)
        except ContactMessage.DoesNotExist:
            return Response({'detail': 'Message not found.'}, status=status.HTTP_404_NOT_FOUND)
        msg.is_resolved = bool(request.data.get('is_resolved', True))
        msg.save(update_fields=['is_resolved'])
        return Response(ContactMessageSerializer(msg).data)
