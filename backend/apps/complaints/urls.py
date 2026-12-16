from django.urls import path
from .views import (
    AdminComplaintStatusView,
    ComplaintListCreateView,
    ComplaintResponseCreateView,
)

urlpatterns = [
    path('', ComplaintListCreateView.as_view(), name='complaint-list-create'),
    path('<int:pk>/respond/', ComplaintResponseCreateView.as_view(), name='complaint-respond'),
    path('<int:pk>/status/', AdminComplaintStatusView.as_view(), name='complaint-status'),
]
