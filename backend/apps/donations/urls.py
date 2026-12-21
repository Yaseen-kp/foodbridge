from django.urls import path
from .views import (
    DonorHistoryView,
    FoodImageDeleteView,
    FoodListingDetailView,
    FoodListingListCreateView,
    InformRecipientView,
    MyFoodListingsView,
    NearbyEligibleRecipientsView,
    ReverseGeocodeView,
)

urlpatterns = [
    path('listings/', FoodListingListCreateView.as_view(), name='food-listing-list-create'),
    path('listings/<int:pk>/', FoodListingDetailView.as_view(), name='food-listing-detail'),
    path(
        'listings/<int:pk>/nearby-recipients/',
        NearbyEligibleRecipientsView.as_view(),
        name='listing-nearby-recipients',
    ),
    path(
        'listings/<int:pk>/inform-recipient/',
        InformRecipientView.as_view(),
        name='listing-inform-recipient',
    ),
    path('my-listings/', MyFoodListingsView.as_view(), name='donor-my-listings'),
    path('images/<int:pk>/', FoodImageDeleteView.as_view(), name='food-image-delete'),
    path('donor/history/', DonorHistoryView.as_view(), name='donor-history'),
    path('reverse-geocode/', ReverseGeocodeView.as_view(), name='reverse-geocode'),
]
