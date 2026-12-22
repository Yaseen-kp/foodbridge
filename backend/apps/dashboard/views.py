from django.db import transaction
from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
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
from apps.notifications.services import (
    create_notification,
    dispatch_match_approval_notifications,
)
from apps.requests.models import FoodRequest
from apps.requests.serializers import FoodRequestSerializer
from apps.requests.views import _generate_pickup_code
from .ai_matching import (
    _compute_compatibility,
    recommend_recipients_for_listing,
)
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
        completed_qs = FoodRequest.objects.filter(status=FoodRequest.STATUS_COMPLETED).select_related('listing')
        total_quantity_donated = (
            completed_qs.aggregate(total=Sum('requested_quantity'))['total'] or 0
        )
        total_donations_completed = completed_qs.count()
        total_recipients_served = completed_qs.values('recipient_id').distinct().count()

        estimated_kg_saved = 0.0
        for req in completed_qs:
            qty = req.requested_quantity or 0
            if req.listing.unit == 'kg':
                estimated_kg_saved += float(qty)
            else:
                estimated_kg_saved += float(qty) * 0.45
        estimated_kg_saved = round(estimated_kg_saved, 1)
        co2_prevented_kg = round(estimated_kg_saved * 2.5, 1)
        waste_reduction_rate_pct = (
            round((total_quantity_donated / total_quantity_listed) * 100, 1)
            if total_quantity_listed
            else 0.0
        )

        meals_by_category = list(
            completed_qs.values('listing__category')
            .annotate(total_meals=Sum('requested_quantity'))
            .order_by('-total_meals')
        )
        meals_by_dietary = list(
            completed_qs.values('listing__dietary_type')
            .annotate(total_meals=Sum('requested_quantity'))
            .order_by('-total_meals')
        )
        daily_trend_qs = (
            completed_qs.annotate(day=TruncDate('completed_at'))
            .values('day')
            .annotate(
                meals_redistributed=Sum('requested_quantity'),
                donations_completed=Count('id'),
            )
            .order_by('day')
        )
        redistribution_trend = [
            {
                'date': str(item['day']) if item['day'] else 'Recent',
                'meals_redistributed': item['meals_redistributed'] or 0,
                'donations_completed': item['donations_completed'] or 0,
            }
            for item in daily_trend_qs
        ][-10:]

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
                    'total_donations_completed': total_donations_completed,
                    'total_recipients_served': total_recipients_served,
                },
                'waste_reduction': {
                    'total_meals_donated': total_quantity_listed,
                    'total_meals_redistributed': total_quantity_donated,
                    'total_donations_completed': total_donations_completed,
                    'total_recipients_served': total_recipients_served,
                    'estimated_kg_saved': estimated_kg_saved,
                    'co2_prevented_kg': co2_prevented_kg,
                    'waste_reduction_rate_pct': waste_reduction_rate_pct,
                    'meals_by_category': meals_by_category,
                    'meals_by_dietary': meals_by_dietary,
                    'redistribution_trend': redistribution_trend,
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


class AdminAIRecommendationsView(APIView):
    """Step 5: Compute Pandas + Geopy + Weighted Priority AI recommendations for Admin."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        expire_stale_listings()
        try:
            radius_km = float(request.query_params.get('radius_km', 25))
        except (TypeError, ValueError):
            radius_km = 25.0

        active_qs = (
            FoodListing.objects.filter(
                status__in=[FoodListing.STATUS_AVAILABLE, FoodListing.STATUS_PARTIALLY_CLAIMED],
                available_quantity__gt=0,
                expires_at__gt=timezone.now(),
            )
            .select_related('donor', 'donor__profile')
            .order_by('-created_at')
        )

        active_summaries = [
            {
                'id': item.id,
                'title': item.title,
                'available_quantity': item.available_quantity,
                'total_quantity': item.total_quantity,
                'unit': item.unit,
                'dietary_type': item.dietary_type,
                'city': item.city,
                'expires_at': item.expires_at,
                'donor_name': (
                    getattr(getattr(item.donor, 'profile', None), 'organization_name', '')
                    or getattr(getattr(item.donor, 'profile', None), 'full_name', '')
                    or item.donor.username
                ),
            }
            for item in active_qs
        ]

        listing_id = request.query_params.get('listing_id')
        selected_listing = None
        if listing_id:
            selected_listing = (
                FoodListing.objects.select_related('donor', 'donor__profile')
                .filter(pk=listing_id)
                .first()
            )
        elif active_qs.exists():
            selected_listing = active_qs.first()

        if not selected_listing:
            return Response(
                {
                    'active_listings': active_summaries,
                    'selected_result': None,
                }
            )

        result = recommend_recipients_for_listing(selected_listing, radius_km=radius_km)
        return Response(
            {
                'active_listings': active_summaries,
                'selected_result': result,
            }
        )


class AdminApproveAIMatchView(APIView):
    """Step 5 & 6: Admin approves a recommended match, locks inventory, and notifies via Email/SMS/App."""

    permission_classes = [IsAdminRole]

    @transaction.atomic
    def post(self, request):
        listing_id = request.data.get('listing_id')
        recipient_id = request.data.get('recipient_id')
        fulfillment_type = request.data.get('fulfillment_type', FoodRequest.FULFILLMENT_SELF_PICKUP)
        admin_note = (request.data.get('admin_note') or '').strip()

        if not listing_id or not recipient_id:
            return Response(
                {'detail': 'listing_id and recipient_id are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if fulfillment_type not in (
            FoodRequest.FULFILLMENT_SELF_PICKUP,
            FoodRequest.FULFILLMENT_DELIVERY,
        ):
            return Response(
                {'detail': 'Invalid fulfillment_type.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            listing = (
                FoodListing.objects.select_for_update()
                .select_related('donor', 'donor__profile')
                .get(pk=listing_id)
            )
        except FoodListing.DoesNotExist:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            recipient = User.objects.select_related('profile').get(
                pk=recipient_id, role=User.ROLE_RECIPIENT, is_active=True
            )
        except User.DoesNotExist:
            return Response({'detail': 'Recipient organization not found.'}, status=status.HTTP_404_NOT_FOUND)

        listing.refresh_status(save=True)
        if listing.is_expired or listing.status in (
            FoodListing.STATUS_EXPIRED,
            FoodListing.STATUS_CANCELLED,
            FoodListing.STATUS_CLAIMED,
        ) or listing.available_quantity < 1:
            return Response(
                {'detail': 'Mandatory safety check failed: Listing is expired, cancelled, or out of stock.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        rec_profile = getattr(recipient, 'profile', None)
        pref = getattr(rec_profile, 'dietary_preference', 'both') if rec_profile else 'both'
        diet_ok, _, diet_reason = _compute_compatibility(listing.dietary_type, pref)
        if not diet_ok:
            return Response({'detail': diet_reason}, status=status.HTTP_400_BAD_REQUEST)

        default_qty = (
            min(int(rec_profile.people_count), listing.available_quantity)
            if rec_profile and rec_profile.people_count
            else listing.available_quantity
        )
        raw_qty = request.data.get('allocated_quantity')
        try:
            allocated_qty = int(raw_qty) if raw_qty not in (None, '') else default_qty
        except (TypeError, ValueError):
            return Response({'detail': 'Invalid allocated_quantity.'}, status=status.HTTP_400_BAD_REQUEST)

        if allocated_qty < 1 or allocated_qty > listing.available_quantity:
            return Response(
                {'detail': f'Allocated quantity must be between 1 and {listing.available_quantity}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_delivery = fulfillment_type == FoodRequest.FULFILLMENT_DELIVERY
        delivery_address = (
            request.data.get('delivery_address')
            or (rec_profile.address if rec_profile else '')
            or ''
        ).strip()
        if is_delivery and not delivery_address:
            return Response(
                {'detail': 'Recipient address is required for volunteer delivery.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing_pending = (
            FoodRequest.objects.select_for_update()
            .filter(listing=listing, recipient=recipient, status=FoodRequest.STATUS_PENDING)
            .first()
        )
        note_text = admin_note or 'Approved via Admin AI Recommendation Engine'
        pickup_code = _generate_pickup_code()
        now = timezone.now()

        if existing_pending:
            food_request = existing_pending
            food_request.requested_quantity = allocated_qty
            food_request.status = FoodRequest.STATUS_APPROVED
            food_request.admin_recommended = True
            food_request.recipient_confirmed = False
            food_request.donor_note = note_text
            food_request.pickup_code = pickup_code
            food_request.approved_at = now
            food_request.fulfillment_type = fulfillment_type
            food_request.delivery_status = (
                FoodRequest.DELIVERY_AWAITING_VOLUNTEER
                if is_delivery and not food_request.volunteer
                else food_request.delivery_status
            )
            if is_delivery:
                food_request.delivery_address = delivery_address
                food_request.delivery_latitude = getattr(rec_profile, 'latitude', None)
                food_request.delivery_longitude = getattr(rec_profile, 'longitude', None)
            food_request.save()
        else:
            food_request = FoodRequest.objects.create(
                listing=listing,
                recipient=recipient,
                requested_quantity=allocated_qty,
                status=FoodRequest.STATUS_APPROVED,
                admin_recommended=True,
                recipient_confirmed=False,
                message='Matched by Admin AI Recommendation Engine',
                donor_note=note_text,
                pickup_code=pickup_code,
                approved_at=now,
                fulfillment_type=fulfillment_type,
                delivery_status=(
                    FoodRequest.DELIVERY_AWAITING_VOLUNTEER if is_delivery else FoodRequest.DELIVERY_NONE
                ),
                delivery_address=delivery_address if is_delivery else '',
                delivery_latitude=getattr(rec_profile, 'latitude', None) if is_delivery else None,
                delivery_longitude=getattr(rec_profile, 'longitude', None) if is_delivery else None,
            )

        listing.available_quantity -= allocated_qty
        listing.refresh_status(save=False)
        listing.save(update_fields=['available_quantity', 'status', 'updated_at'])

        # Step 6: Notify recipient across In-App, Django Email, and SMS API
        channels = dispatch_match_approval_notifications(food_request, listing, extra_note=note_text)

        rec_name = (
            (rec_profile.organization_name or rec_profile.full_name)
            if rec_profile
            else recipient.username
        )
        create_notification(
            user=listing.donor,
            title='Admin Matched & Approved Recipient',
            message=(
                f'Admin matched {allocated_qty} {listing.unit} of "{listing.title}" to {rec_name}. '
                f'Pickup Code: {pickup_code}.'
            ),
            notification_type='request_approved',
            related_request=food_request,
            related_listing=listing,
        )

        if is_delivery and not food_request.volunteer:
            for vol in User.objects.filter(role=User.ROLE_VOLUNTEER, is_active=True):
                create_notification(
                    user=vol,
                    title='AI-Matched Delivery Ready for Pickup',
                    message=(
                        f'Deliver {allocated_qty} {listing.unit} of "{listing.title}" '
                        f'from {listing.pickup_address} to {delivery_address}.'
                    ),
                    notification_type='delivery_available',
                    related_request=food_request,
                    related_listing=listing,
                )

        return Response(
            {
                'message': f'Approved {allocated_qty} {listing.unit} for {rec_name} and notified recipient.',
                'notification_channels': channels,
                'request': FoodRequestSerializer(food_request, context={'request': request}).data,
            },
            status=status.HTTP_201_CREATED,
        )
