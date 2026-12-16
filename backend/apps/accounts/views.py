from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.notifications.services import create_notification
from .models import OrganizationVerification, User, UserProfile
from .permissions import IsAdminRole
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    OrganizationVerificationSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
)


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'message': 'Registration successful.',
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        UserProfile.objects.get_or_create(
            user=request.user,
            defaults={'full_name': request.user.username or request.user.email.split('@')[0]},
        )
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.update(request.user, serializer.validated_data)
        return Response(
            {
                'message': 'Profile updated successfully.',
                'user': UserSerializer(user).data,
            }
        )


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        return Response({'message': 'Password updated successfully.'})


class SaveFcmTokenView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        token = request.data.get('fcm_token', '').strip()
        profile, _ = UserProfile.objects.get_or_create(
            user=request.user,
            defaults={'full_name': request.user.username or request.user.email.split('@')[0]},
        )
        profile.fcm_token = token
        profile.save(update_fields=['fcm_token', 'updated_at'])
        return Response({'message': 'Notification token updated.'})


class VerificationListCreateView(generics.ListCreateAPIView):
    serializer_class = OrganizationVerificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return OrganizationVerification.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, status=OrganizationVerification.STATUS_PENDING)


class AdminUserListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        qs = User.objects.select_related('profile').all()
        role = self.request.query_params.get('role')
        if role:
            qs = qs.filter(role=role)
        verified = self.request.query_params.get('is_verified')
        if verified in ('true', 'false'):
            qs = qs.filter(is_verified=(verified == 'true'))
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(email__icontains=search) | qs.filter(
                profile__full_name__icontains=search
            ) | qs.filter(profile__organization_name__icontains=search)
        return qs.distinct()


class AdminUserUpdateView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user == request.user and request.data.get('is_active') is False:
            return Response(
                {'detail': 'You cannot deactivate your own admin account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        updated_fields = []
        if 'is_active' in request.data:
            user.is_active = bool(request.data['is_active'])
            updated_fields.append('is_active')
        if 'is_verified' in request.data:
            user.is_verified = bool(request.data['is_verified'])
            updated_fields.append('is_verified')

        if updated_fields:
            user.save(update_fields=updated_fields + ['updated_at'])

        return Response({'message': 'User updated.', 'user': UserSerializer(user).data})


class AdminVerificationListView(generics.ListAPIView):
    serializer_class = OrganizationVerificationSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        qs = OrganizationVerification.objects.select_related('user', 'reviewed_by').all()
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        org_type = self.request.query_params.get('organization_type')
        if org_type:
            qs = qs.filter(organization_type=org_type)
        return qs


class AdminVerificationReviewView(APIView):
    permission_classes = [IsAdminRole]

    @transaction.atomic
    def patch(self, request, pk):
        try:
            verification = OrganizationVerification.objects.select_for_update().get(pk=pk)
        except OrganizationVerification.DoesNotExist:
            return Response(
                {'detail': 'Verification record not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        decision = request.data.get('status')
        if decision not in (
            OrganizationVerification.STATUS_APPROVED,
            OrganizationVerification.STATUS_REJECTED,
        ):
            return Response(
                {'detail': 'Status must be "approved" or "rejected".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        verification.status = decision
        verification.admin_notes = request.data.get('admin_notes', '')
        verification.reviewed_by = request.user
        verification.reviewed_at = timezone.now()
        verification.save()

        user = verification.user
        user.is_verified = decision == OrganizationVerification.STATUS_APPROVED
        user.save(update_fields=['is_verified', 'updated_at'])

        create_notification(
            user=user,
            title=f'Organization Verification {decision.title()}',
            message=(
                f'Your verification request for "{verification.organization_name}" '
                f'has been {decision}.'
                + (f' Note: {verification.admin_notes}' if verification.admin_notes else '')
            ),
            notification_type='verification_update',
        )

        return Response(
            {
                'message': f'Verification {decision}.',
                'verification': OrganizationVerificationSerializer(
                    verification, context={'request': request}
                ).data,
            }
        )
