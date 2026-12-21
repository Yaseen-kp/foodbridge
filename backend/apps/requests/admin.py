from django.contrib import admin
from .models import EnquiryMessage, EnquiryThread, FoodRequest

admin.site.register(FoodRequest)
admin.site.register(EnquiryThread)
admin.site.register(EnquiryMessage)
