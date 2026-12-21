import secrets
import string
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsDonor, IsRecipient
from apps.donations.models import FoodListing
from apps.donations.services import expire_stale_listings
from apps.notifications.services import create_notification
from .models import EnquiryMessage, EnquiryThread, FoodRequest
from .serializers import (
    EnquiryMessageSerializer,
    EnquiryThreadDetailSerializer,
    EnquiryThreadSerializer,
    FoodRequestCreateSerializer,
    FoodRequestSerializer,
)


def _generate_pickup_code():
    digits = ''.join(secrets.choice(string.digits) for _ in range(4))
    return f'FB-{digits}'


class FoodRequestListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsRecipient()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        user = request.user
        qs = FoodRequest.objects.select_related(
            'listing',
            'listing__donor',
            'listing__donor__profile',
            'recipient',
            'recipient__profile',
        ).prefetch_related('listing__images', 'feedback')

        if user.role == 'recipient':
            qs = qs.filter(recipient=user)
        elif user.role == 'donor':
            qs = qs.filter(listing__donor=user)

        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        listing_id = request.query_params.get('listing_id')
        if listing_id:
            qs = qs.filter(listing_id=listing_id)

        serializer = FoodRequestSerializer(qs, many=True, context={'request': request})
        return Response({'count': qs.count(), 'results': serializer.data})

    @transaction.atomic
    def post(self, request):
        serializer = FoodRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        listing_id = serializer.validated_data['listing_id']
        requested_quantity = serializer.validated_data['requested_quantity']
        message = serializer.validated_data.get('message', '')

        try:
            listing = FoodListing.objects.select_for_update().select_related('donor').get(pk=listing_id)
        except FoodListing.DoesNotExist:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)

        if listing.donor == request.user:
            return Response(
                {'detail': 'You cannot request your own food listing.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        listing.refresh_status(save=True)

        if listing.is_expired or listing.status == FoodListing.STATUS_EXPIRED:
            return Response(
                {'detail': 'This food listing has expired and can no longer be requested.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if listing.status in (FoodListing.STATUS_CANCELLED, FoodListing.STATUS_CLAIMED) or listing.available_quantity == 0:
            return Response(
                {'detail': 'This food listing is no longer available.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if requested_quantity > listing.available_quantity:
            return Response(
                {
                    'detail': f'Only {listing.available_quantity} {listing.unit} remain available.'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if FoodRequest.objects.filter(
            listing=listing, recipient=request.user, status=FoodRequest.STATUS_PENDING
        ).exists():
            return Response(
                {'detail': 'You already have a pending request for this listing.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        food_request = FoodRequest.objects.create(
            listing=listing,
            recipient=request.user,
            requested_quantity=requested_quantity,
            message=message,
            status=FoodRequest.STATUS_PENDING,
        )

        rec_profile = getattr(request.user, 'profile', None)
        rec_name = (
            (rec_profile.organization_name or rec_profile.full_name)
            if rec_profile
            else request.user.username
        )
        create_notification(
            user=listing.donor,
            title='New Food Request Received',
            message=f'{rec_name} requested {requested_quantity} {listing.unit} of "{listing.title}".',
            notification_type='request_received',
            related_request=food_request,
            related_listing=listing,
        )

        return Response(
            FoodRequestSerializer(food_request, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class MyRecipientRequestsView(generics.ListAPIView):
    serializer_class = FoodRequestSerializer
    permission_classes = [IsRecipient]
    pagination_class = None

    def get_queryset(self):
        expire_stale_listings()
        qs = (
            FoodRequest.objects.filter(recipient=self.request.user)
            .select_related(
                'listing',
                'listing__donor',
                'listing__donor__profile',
                'recipient',
                'recipient__profile',
            )
            .prefetch_related('listing__images', 'feedback')
        )
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs


class DonorIncomingRequestsView(generics.ListAPIView):
    serializer_class = FoodRequestSerializer
    permission_classes = [IsDonor]
    pagination_class = None

    def get_queryset(self):
        expire_stale_listings()
        qs = (
            FoodRequest.objects.filter(listing__donor=self.request.user)
            .select_related(
                'listing',
                'listing__donor',
                'listing__donor__profile',
                'recipient',
                'recipient__profile',
            )
            .prefetch_related('listing__images', 'feedback')
        )
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        listing_id = self.request.query_params.get('listing_id')
        if listing_id:
            qs = qs.filter(listing_id=listing_id)
        return qs


class ApproveFoodRequestView(APIView):
    permission_classes = [IsDonor]

    @transaction.atomic
    def post(self, request, pk):
        try:
            food_request = FoodRequest.objects.select_for_update().get(pk=pk)
        except FoodRequest.DoesNotExist:
            return Response({'detail': 'Request not found.'}, status=status.HTTP_404_NOT_FOUND)

        listing = FoodListing.objects.select_for_update().get(pk=food_request.listing_id)

        if listing.donor != request.user:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        if food_request.status != FoodRequest.STATUS_PENDING:
            return Response(
                {'detail': f'Cannot approve a request with status "{food_request.status}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        listing.refresh_status(save=True)
        if listing.is_expired or listing.status == FoodListing.STATUS_EXPIRED:
            return Response(
                {'detail': 'Cannot approve request because this food listing has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if listing.status == FoodListing.STATUS_CANCELLED:
            return Response(
                {'detail': 'Cannot approve request for a cancelled listing.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if food_request.requested_quantity > listing.available_quantity:
            return Response(
                {
                    'detail': f'Insufficient remaining quantity ({listing.available_quantity} {listing.unit} available, {food_request.requested_quantity} requested).'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        listing.available_quantity -= food_request.requested_quantity
        listing.refresh_status(save=False)
        listing.save(update_fields=['available_quantity', 'status', 'updated_at'])

        food_request.status = FoodRequest.STATUS_APPROVED
        food_request.donor_note = request.data.get('donor_note', '')
        food_request.pickup_code = _generate_pickup_code()
        food_request.approved_at = timezone.now()
        food_request.save()

        create_notification(
            user=food_request.recipient,
            title='Food Request Approved!',
            message=(
                f'Your request for {food_request.requested_quantity} {listing.unit} of "{listing.title}" '
                f'was approved! Pickup code: {food_request.pickup_code}. Address: {listing.pickup_address}'
            ),
            notification_type='request_approved',
            related_request=food_request,
            related_listing=listing,
        )

        return Response(
            {
                'message': 'Request approved and inventory updated.',
                'request': FoodRequestSerializer(food_request, context={'request': request}).data,
            }
        )


class RejectFoodRequestView(APIView):
    permission_classes = [IsDonor]

    @transaction.atomic
    def post(self, request, pk):
        try:
            food_request = FoodRequest.objects.select_for_update().select_related('listing').get(pk=pk)
        except FoodRequest.DoesNotExist:
            return Response({'detail': 'Request not found.'}, status=status.HTTP_404_NOT_FOUND)

        if food_request.listing.donor != request.user:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        if food_request.status != FoodRequest.STATUS_PENDING:
            return Response(
                {'detail': f'Cannot reject a request with status "{food_request.status}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        food_request.status = FoodRequest.STATUS_REJECTED
        food_request.donor_note = request.data.get('donor_note', '')
        food_request.save()

        create_notification(
            user=food_request.recipient,
            title='Food Request Declined',
            message=(
                f'Your request for "{food_request.listing.title}" was declined.'
                + (f' Note: {food_request.donor_note}' if food_request.donor_note else '')
            ),
            notification_type='request_rejected',
            related_request=food_request,
            related_listing=food_request.listing,
        )

        return Response(
            {
                'message': 'Request rejected.',
                'request': FoodRequestSerializer(food_request, context={'request': request}).data,
            }
        )


class CompleteFoodRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        try:
            food_request = FoodRequest.objects.select_for_update().select_related(
                'listing', 'listing__donor', 'recipient'
            ).get(pk=pk)
        except FoodRequest.DoesNotExist:
            return Response({'detail': 'Request not found.'}, status=status.HTTP_404_NOT_FOUND)

        is_donor = food_request.listing.donor == request.user
        is_admin = request.user.role == 'admin'
        if not (is_donor or is_admin):
            return Response(
                {'detail': 'Only the donor or an admin can mark a pickup as completed.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if food_request.status != FoodRequest.STATUS_APPROVED:
            return Response(
                {'detail': 'Only approved requests can be marked as completed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        food_request.status = FoodRequest.STATUS_COMPLETED
        food_request.completed_at = timezone.now()
        food_request.save(update_fields=['status', 'completed_at', 'updated_at'])

        create_notification(
            user=food_request.recipient,
            title='Pickup Completed',
            message=f'Your pickup of {food_request.requested_quantity} {food_request.listing.unit} of "{food_request.listing.title}" is marked complete. Please leave feedback!',
            notification_type='pickup_completed',
            related_request=food_request,
            related_listing=food_request.listing,
        )
        create_notification(
            user=food_request.listing.donor,
            title='Donation Completed',
            message=f'Donation of {food_request.requested_quantity} {food_request.listing.unit} of "{food_request.listing.title}" is complete and recorded in history.',
            notification_type='pickup_completed',
            related_request=food_request,
            related_listing=food_request.listing,
        )

        return Response(
            {
                'message': 'Pickup marked as completed.',
                'request': FoodRequestSerializer(food_request, context={'request': request}).data,
            }
        )


class CancelFoodRequestView(APIView):
    permission_classes = [IsRecipient]

    @transaction.atomic
    def post(self, request, pk):
        try:
            food_request = FoodRequest.objects.select_for_update().get(pk=pk)
        except FoodRequest.DoesNotExist:
            return Response({'detail': 'Request not found.'}, status=status.HTTP_404_NOT_FOUND)

        if food_request.recipient != request.user:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        if food_request.status not in (FoodRequest.STATUS_PENDING, FoodRequest.STATUS_APPROVED):
            return Response(
                {'detail': f'Cannot cancel a request with status "{food_request.status}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        listing = FoodListing.objects.select_for_update().get(pk=food_request.listing_id)
        was_approved = food_request.status == FoodRequest.STATUS_APPROVED
        if was_approved:
            listing.available_quantity = min(
                listing.total_quantity,
                listing.available_quantity + food_request.requested_quantity,
            )
            listing.refresh_status(save=False)
            listing.save(update_fields=['available_quantity', 'status', 'updated_at'])

        food_request.status = FoodRequest.STATUS_CANCELLED
        food_request.save(update_fields=['status', 'updated_at'])

        if was_approved:
            create_notification(
                user=listing.donor,
                title='Approved Request Cancelled',
                message=f'Recipient cancelled their approved pickup for "{listing.title}". {food_request.requested_quantity} {listing.unit} were restored.',
                notification_type='system',
                related_request=food_request,
                related_listing=listing,
            )

        return Response(
            {
                'message': 'Request cancelled.',
                'request': FoodRequestSerializer(food_request, context={'request': request}).data,
            }
        )


def _sender_display_name(user):
    profile = getattr(user, 'profile', None)
    if profile:
        return profile.organization_name or profile.full_name or user.username
    return user.username


class EnquiryThreadListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role not in (User.ROLE_DONOR, User.ROLE_RECIPIENT):
            return Response({'total_unread': 0, 'results': []})

        threads = (
            EnquiryThread.objects.filter(Q(donor=request.user) | Q(recipient=request.user))
            .select_related('listing', 'donor', 'donor__profile', 'recipient', 'recipient__profile')
            .prefetch_related('messages')
        )
        serialized = EnquiryThreadSerializer(threads, many=True, context={'request': request}).data
        total_unread = sum(item['unread_count'] for item in serialized)
        return Response({'total_unread': total_unread, 'results': serialized})


class EnquiryThreadStartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.role not in (User.ROLE_DONOR, User.ROLE_RECIPIENT):
            return Response(
                {'detail': 'Only donors and recipients can participate in enquiry chats.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        listing_id = request.data.get('listing_id')
        try:
            listing = FoodListing.objects.select_related('donor', 'donor__profile').get(pk=listing_id)
        except (FoodListing.DoesNotExist, TypeError, ValueError):
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.role == User.ROLE_RECIPIENT:
            if listing.donor_id == request.user.id:
                return Response(
                    {'detail': 'You cannot chat with yourself.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            donor_user = listing.donor
            recipient_user = request.user
        else:
            if listing.donor_id != request.user.id:
                return Response(
                    {'detail': 'Donors can only chat regarding their own food listings.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            recipient_id = request.data.get('recipient_id')
            try:
                recipient_user = User.objects.get(pk=recipient_id, role=User.ROLE_RECIPIENT)
            except (User.DoesNotExist, TypeError, ValueError):
                return Response(
                    {'detail': 'Valid recipient_id is required.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            donor_user = request.user

        thread, _ = EnquiryThread.objects.get_or_create(
            listing=listing,
            donor=donor_user,
            recipient=recipient_user,
        )

        initial_message = (request.data.get('message') or '').strip()
        if initial_message:
            EnquiryMessage.objects.create(
                thread=thread,
                sender=request.user,
                body=initial_message,
            )
            thread.save(update_fields=['updated_at'])
            receiver = donor_user if request.user.id == recipient_user.id else recipient_user
            create_notification(
                user=receiver,
                title=f'New Enquiry on "{listing.title}"',
                message=f'{_sender_display_name(request.user)}: {initial_message[:120]}',
                notification_type='enquiry_message',
                related_listing=listing,
            )

        thread.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        return Response(
            EnquiryThreadDetailSerializer(thread, context={'request': request}).data,
            status=status.HTTP_200_OK,
        )


class EnquiryThreadDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        try:
            thread = (
                EnquiryThread.objects.select_related(
                    'listing', 'donor', 'donor__profile', 'recipient', 'recipient__profile'
                )
                .prefetch_related('messages__sender__profile')
                .get(pk=pk)
            )
        except EnquiryThread.DoesNotExist:
            return Response({'detail': 'Chat thread not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.id not in (thread.donor_id, thread.recipient_id):
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        thread.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        return Response(EnquiryThreadDetailSerializer(thread, context={'request': request}).data)


class EnquiryMessageCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            thread = EnquiryThread.objects.select_related(
                'listing', 'donor', 'recipient'
            ).get(pk=pk)
        except EnquiryThread.DoesNotExist:
            return Response({'detail': 'Chat thread not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.id not in (thread.donor_id, thread.recipient_id):
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        body = (request.data.get('body') or '').strip()
        if not body:
            return Response({'detail': 'Message text cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)

        msg = EnquiryMessage.objects.create(
            thread=thread,
            sender=request.user,
            body=body,
        )
        thread.save(update_fields=['updated_at'])

        receiver = thread.donor if request.user.id == thread.recipient_id else thread.recipient
        create_notification(
            user=receiver,
            title=f'New Message on "{thread.listing.title}"',
            message=f'{_sender_display_name(request.user)}: {body[:120]}',
            notification_type='enquiry_message',
            related_listing=thread.listing,
        )

        return Response(
            EnquiryMessageSerializer(msg, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )
