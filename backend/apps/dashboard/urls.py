from django.urls import path
from .views import (
    AdminAIRecommendationsView,
    AdminApproveAIMatchView,
    AdminContactMessagesView,
    AdminListingsView,
    AdminOverviewView,
    AdminRequestsView,
    ContactMessageCreateView,
    PublicImpactStatsView,
)

urlpatterns = [
    path('public-stats/', PublicImpactStatsView.as_view(), name='public-impact-stats'),
    path('contact/', ContactMessageCreateView.as_view(), name='public-contact-create'),
    path('admin/overview/', AdminOverviewView.as_view(), name='admin-overview'),
    path('admin/ai-recommendations/', AdminAIRecommendationsView.as_view(), name='admin-ai-recommendations'),
    path(
        'admin/ai-recommendations/approve/',
        AdminApproveAIMatchView.as_view(),
        name='admin-ai-recommendations-approve',
    ),
    path('admin/listings/', AdminListingsView.as_view(), name='admin-listings'),
    path('admin/requests/', AdminRequestsView.as_view(), name='admin-requests'),
    path('admin/contact-messages/', AdminContactMessagesView.as_view(), name='admin-contacts'),
    path(
        'admin/contact-messages/<int:pk>/',
        AdminContactMessagesView.as_view(),
        name='admin-contact-detail',
    ),
]
