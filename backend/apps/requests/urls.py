from django.urls import path
from .views import (
    ApproveFoodRequestView,
    CancelFoodRequestView,
    CompleteFoodRequestView,
    DonorIncomingRequestsView,
    FoodRequestListCreateView,
    MyRecipientRequestsView,
    RejectFoodRequestView,
)

urlpatterns = [
    path('', FoodRequestListCreateView.as_view(), name='food-request-list-create'),
    path('my/', MyRecipientRequestsView.as_view(), name='recipient-my-requests'),
    path('incoming/', DonorIncomingRequestsView.as_view(), name='donor-incoming-requests'),
    path('<int:pk>/approve/', ApproveFoodRequestView.as_view(), name='food-request-approve'),
    path('<int:pk>/reject/', RejectFoodRequestView.as_view(), name='food-request-reject'),
    path('<int:pk>/complete/', CompleteFoodRequestView.as_view(), name='food-request-complete'),
    path('<int:pk>/cancel/', CancelFoodRequestView.as_view(), name='food-request-cancel'),
]
