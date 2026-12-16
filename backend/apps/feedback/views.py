from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsRecipient
from apps.notifications.services import create_notification
from apps.requests.models import FoodRequest
from .models import DonationFeedback
from .serializers import DonationFeedbackSerializer


class DonationFeedbackListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsRecipient()]
        return [permissions.AllowAny()]

    def get(self, request):
        qs = DonationFeedback.objects.select_related(
            'food_request',
            'food_request__listing',
            'donor',
            'donor__profile',
            'recipient',
            'recipient__profile',
        )
        donor_id = request.query_params.get('donor_id')
        if donor_id:
            qs = qs.filter(donor_id=donor_id)
        elif request.user.is_authenticated:
            if request.user.role == 'donor':
                qs = qs.filter(donor=request.user)
            elif request.user.role == 'recipient':
                qs = qs.filter(recipient=request.user)
        else:
            qs = qs[:20]

        serializer = DonationFeedbackSerializer(qs, many=True)
        return Response({'results': serializer.data})

    def post(self, request):
        food_request_id = request.data.get('food_request')
        try:
            food_req = FoodRequest.objects.select_related('listing', 'listing__donor').get(
                pk=food_request_id
            )
        except (FoodRequest.DoesNotExist, TypeError, ValueError):
            return Response({'detail': 'Food request not found.'}, status=status.HTTP_404_NOT_FOUND)

        if food_req.recipient != request.user:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        if food_req.status != FoodRequest.STATUS_COMPLETED:
            return Response(
                {'detail': 'Feedback can only be submitted after pickup is completed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if hasattr(food_req, 'feedback'):
            return Response(
                {'detail': 'Feedback has already been submitted for this pickup.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = DonationFeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        feedback = serializer.save(
            food_request=food_req,
            donor=food_req.listing.donor,
            recipient=request.user,
        )

        create_notification(
            user=food_req.listing.donor,
            title='New Donation Rating Received',
            message=f'You received a {feedback.rating}/5 rating for "{food_req.listing.title}".',
            notification_type='system',
            related_request=food_req,
            related_listing=food_req.listing,
        )

        return Response(DonationFeedbackSerializer(feedback).data, status=status.HTTP_201_CREATED)
