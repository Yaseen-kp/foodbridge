from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole
from apps.notifications.services import create_notification
from .models import Complaint, ComplaintResponse
from .serializers import ComplaintResponseSerializer, ComplaintSerializer


class ComplaintListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = Complaint.objects.select_related(
            'reporter',
            'reporter__profile',
            'reported_user',
            'related_listing',
        ).prefetch_related('responses__responder__profile')

        if request.user.role != 'admin' and not request.user.is_superuser:
            qs = qs.filter(reporter=request.user)

        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        category = request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)

        return Response({'results': ComplaintSerializer(qs, many=True).data})

    def post(self, request):
        serializer = ComplaintSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        complaint = serializer.save(reporter=request.user)
        return Response(ComplaintSerializer(complaint).data, status=status.HTTP_201_CREATED)


class ComplaintResponseCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            complaint = Complaint.objects.get(pk=pk)
        except Complaint.DoesNotExist:
            return Response({'detail': 'Complaint not found.'}, status=status.HTTP_404_NOT_FOUND)

        is_admin = request.user.role == 'admin' or request.user.is_superuser
        if not is_admin and complaint.reporter != request.user:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        message = request.data.get('message', '').strip()
        if not message:
            return Response({'detail': 'Response message is required.'}, status=status.HTTP_400_BAD_REQUEST)

        resp = ComplaintResponse.objects.create(
            complaint=complaint,
            responder=request.user,
            message=message,
        )

        new_status = request.data.get('status')
        if is_admin and new_status in (
            Complaint.STATUS_OPEN,
            Complaint.STATUS_IN_REVIEW,
            Complaint.STATUS_RESOLVED,
            Complaint.STATUS_DISMISSED,
        ):
            complaint.status = new_status
            complaint.save(update_fields=['status', 'updated_at'])

        if is_admin and complaint.reporter != request.user:
            create_notification(
                user=complaint.reporter,
                title=f'Complaint Update: {complaint.subject}',
                message=f'Admin responded to your complaint ({complaint.status}): {message[:120]}',
                notification_type='complaint_update',
            )

        return Response(
            {
                'message': 'Response added.',
                'response': ComplaintResponseSerializer(resp).data,
                'complaint': ComplaintSerializer(complaint).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminComplaintStatusView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        try:
            complaint = Complaint.objects.get(pk=pk)
        except Complaint.DoesNotExist:
            return Response({'detail': 'Complaint not found.'}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get('status')
        if new_status not in (
            Complaint.STATUS_OPEN,
            Complaint.STATUS_IN_REVIEW,
            Complaint.STATUS_RESOLVED,
            Complaint.STATUS_DISMISSED,
        ):
            return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)

        complaint.status = new_status
        complaint.save(update_fields=['status', 'updated_at'])

        create_notification(
            user=complaint.reporter,
            title='Complaint Status Updated',
            message=f'Your complaint "{complaint.subject}" is now marked as {new_status.replace("_", " ")}.',
            notification_type='complaint_update',
        )
        return Response(ComplaintSerializer(complaint).data)
