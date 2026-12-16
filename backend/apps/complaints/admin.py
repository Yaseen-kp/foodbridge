from django.contrib import admin
from .models import Complaint, ComplaintResponse

admin.site.register(Complaint)
admin.site.register(ComplaintResponse)
