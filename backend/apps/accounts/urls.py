from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AdminUserListView,
    AdminUserUpdateView,
    AdminVerificationListView,
    AdminVerificationReviewView,
    ChangePasswordView,
    LoginView,
    MeView,
    RegisterView,
    SaveFcmTokenView,
    VerificationListCreateView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('change-password/', ChangePasswordView.as_view(), name='auth-change-password'),
    path('fcm-token/', SaveFcmTokenView.as_view(), name='auth-fcm-token'),
    path('verifications/', VerificationListCreateView.as_view(), name='user-verifications'),
    path('admin/users/', AdminUserListView.as_view(), name='admin-user-list'),
    path('admin/users/<int:pk>/', AdminUserUpdateView.as_view(), name='admin-user-update'),
    path('admin/verifications/', AdminVerificationListView.as_view(), name='admin-verification-list'),
    path(
        'admin/verifications/<int:pk>/review/',
        AdminVerificationReviewView.as_view(),
        name='admin-verification-review',
    ),
]
