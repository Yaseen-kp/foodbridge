from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    """Custom manager using email as the unique login identifier."""

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('An email address is required.')
        email = self.normalize_email(email)
        if not extra_fields.get('username'):
            base_username = email.split('@')[0]
            username = base_username
            counter = 1
            while self.model.objects.filter(username=username).exists():
                username = f'{base_username}{counter}'
                counter += 1
            extra_fields['username'] = username
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('is_verified', True)
        extra_fields['role'] = 'admin'
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    """Core user model supporting Donor, Recipient, and Admin roles."""

    ROLE_DONOR = 'donor'
    ROLE_RECIPIENT = 'recipient'
    ROLE_VOLUNTEER = 'volunteer'
    ROLE_ADMIN = 'admin'

    ROLE_CHOICES = (
        (ROLE_DONOR, 'Donor'),
        (ROLE_RECIPIENT, 'Recipient'),
        (ROLE_VOLUNTEER, 'Volunteer'),
        (ROLE_ADMIN, 'Admin'),
    )

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_DONOR, db_index=True)
    phone = models.CharField(max_length=20, blank=True)
    is_verified = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    class Meta:
        indexes = [
            models.Index(fields=['role', 'is_active']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.email} ({self.role})'


class UserProfile(models.Model):
    """Extended profile details and location metadata for a user."""

    ENTITY_TYPE_CHOICES = (
        ('individual', 'Individual'),
        ('restaurant', 'Restaurant'),
        ('caterer', 'Caterer'),
        ('event_organizer', 'Event Organizer'),
        ('orphanage', 'Orphanage'),
        ('hostel', 'Hostel'),
        ('ngo', 'NGO'),
    )

    DIETARY_PREF_CHOICES = (
        ('both', 'Veg & Non-Veg'),
        ('veg', 'Vegetarian Only'),
        ('non_veg', 'Non-Veg Preferred'),
    )

    URGENCY_LEVEL_CHOICES = (
        ('critical', 'Critical'),
        ('high', 'High'),
        ('medium', 'Medium'),
        ('low', 'Low'),
    )

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    full_name = models.CharField(max_length=150)
    organization_name = models.CharField(max_length=200, blank=True)
    entity_type = models.CharField(
        max_length=30, choices=ENTITY_TYPE_CHOICES, default='individual', db_index=True
    )
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    bio = models.TextField(blank=True)
    people_count = models.PositiveIntegerField(null=True, blank=True, db_index=True)
    dietary_preference = models.CharField(
        max_length=15, choices=DIETARY_PREF_CHOICES, default='both', db_index=True
    )
    urgency_level = models.CharField(
        max_length=15, choices=URGENCY_LEVEL_CHOICES, default='medium', db_index=True
    )
    avatar_url = models.URLField(max_length=500, blank=True)
    fcm_token = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.organization_name or self.full_name or self.user.email


class OrganizationVerification(models.Model):
    """Verification requests for orphanages, hostels, NGOs, and food businesses."""

    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
    )

    ORG_TYPE_CHOICES = (
        ('orphanage', 'Orphanage'),
        ('hostel', 'Hostel'),
        ('ngo', 'NGO'),
        ('restaurant', 'Restaurant'),
        ('caterer', 'Caterer'),
        ('other', 'Other'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='verifications')
    organization_name = models.CharField(max_length=200)
    organization_type = models.CharField(max_length=30, choices=ORG_TYPE_CHOICES, db_index=True)
    registration_number = models.CharField(max_length=100)
    document_url = models.URLField(max_length=500, blank=True)
    document_file = models.FileField(upload_to='verification_docs/', null=True, blank=True)
    contact_person = models.CharField(max_length=150, blank=True)
    address = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True)
    admin_notes = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_verifications',
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['status', 'organization_type']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.organization_name} ({self.status})'
