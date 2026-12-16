from django.urls import path
from .views import DonationFeedbackListCreateView

urlpatterns = [
    path('', DonationFeedbackListCreateView.as_view(), name='feedback-list-create'),
]
