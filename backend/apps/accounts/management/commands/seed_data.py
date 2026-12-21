from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import OrganizationVerification, User, UserProfile
from apps.complaints.models import Complaint
from apps.donations.models import FoodImage, FoodListing
from apps.feedback.models import DonationFeedback
from apps.notifications.models import Notification
from apps.requests.models import FoodRequest


class Command(BaseCommand):
    help = 'Seed initial admin, donors, recipients, verifications, and food listings into MySQL.'

    def handle(self, *args, **options):
        now = timezone.now()

        # 1. Admin account (never publicly registrable)
        admin_user = User.objects.filter(email='seethal@gmail.com').first()
        if not admin_user:
            legacy_admin = User.objects.filter(email='admin@foodbridge.org').first()
            if legacy_admin:
                legacy_admin.email = 'seethal@gmail.com'
                admin_user = legacy_admin
            else:
                admin_user = User(
                    email='seethal@gmail.com',
                    username='seethal',
                    role=User.ROLE_ADMIN,
                    is_staff=True,
                    is_superuser=True,
                    is_verified=True,
                    phone='+91 98000 00001',
                )
        admin_user.username = 'seethal'
        admin_user.role = User.ROLE_ADMIN
        admin_user.is_staff = True
        admin_user.is_superuser = True
        admin_user.is_verified = True
        admin_user.set_password('seethal123')
        admin_user.save()
        UserProfile.objects.update_or_create(
            user=admin_user,
            defaults={
                'full_name': 'Seethal',
                'organization_name': 'Food Bridge HQ',
                'entity_type': 'ngo',
                'city': 'Kochi',
                'address': 'MG Road, Ernakulam, Kochi, Kerala',
                'latitude': 9.9816,
                'longitude': 76.2999,
            },
        )

        # 2. Donors
        donor1, d1_new = User.objects.get_or_create(
            email='donor@greenplate.org',
            defaults={
                'username': 'greenplate',
                'role': User.ROLE_DONOR,
                'is_verified': True,
                'phone': '+91 98111 22334',
            },
        )
        if d1_new:
            donor1.set_password('Donor@12345')
            donor1.save()
        UserProfile.objects.update_or_create(
            user=donor1,
            defaults={
                'full_name': 'Aarav Menon',
                'organization_name': 'Green Plate Bistro',
                'entity_type': 'restaurant',
                'city': 'Kochi',
                'address': '12th Cross, Panampilly Nagar, Kochi, Kerala',
                'latitude': 9.9636,
                'longitude': 76.2954,
                'bio': 'Sustainable neighborhood kitchen donating fresh surplus meals daily.',
            },
        )

        donor2, d2_new = User.objects.get_or_create(
            email='events@royalcaterers.org',
            defaults={
                'username': 'royalcaterers',
                'role': User.ROLE_DONOR,
                'is_verified': True,
                'phone': '+91 98222 33445',
            },
        )
        if d2_new:
            donor2.set_password('Donor@12345')
            donor2.save()
        UserProfile.objects.update_or_create(
            user=donor2,
            defaults={
                'full_name': 'Priya Nair',
                'organization_name': 'Royal Harvest Caterers',
                'entity_type': 'caterer',
                'city': 'Kochi',
                'address': 'Edappally Bypass Junction, Kochi, Kerala',
                'latitude': 10.0261,
                'longitude': 76.3125,
                'bio': 'Corporate & wedding caterers committed to zero food waste.',
            },
        )

        # 3. Recipients
        rec1, r1_new = User.objects.get_or_create(
            email='care@hopehaven.org',
            defaults={
                'username': 'hopehaven',
                'role': User.ROLE_RECIPIENT,
                'is_verified': True,
                'phone': '+91 98333 44556',
            },
        )
        if r1_new:
            rec1.set_password('Recipient@12345')
            rec1.save()
        UserProfile.objects.update_or_create(
            user=rec1,
            defaults={
                'full_name': 'Meera Krishnan',
                'organization_name': 'Hope Haven Orphanage',
                'entity_type': 'orphanage',
                'city': 'Kochi',
                'address': 'Civil Line Road, Kakkanad, Kochi, Kerala',
                'latitude': 10.0159,
                'longitude': 76.3419,
                'people_count': 65,
                'bio': 'Caring for 65 children with daily nutrition and education.',
            },
        )

        rec2, r2_new = User.objects.get_or_create(
            email='warden@sunrisehostel.org',
            defaults={
                'username': 'sunrisehostel',
                'role': User.ROLE_RECIPIENT,
                'is_verified': False,
                'phone': '+91 98444 55667',
            },
        )
        if r2_new:
            rec2.set_password('Recipient@12345')
            rec2.save()
        UserProfile.objects.update_or_create(
            user=rec2,
            defaults={
                'full_name': 'Rohan Varghese',
                'organization_name': 'Sunrise Youth Hostel',
                'entity_type': 'hostel',
                'city': 'Kochi',
                'address': 'University Road, Kalamassery, Kochi, Kerala',
                'latitude': 10.0548,
                'longitude': 76.3220,
                'people_count': 45,
                'bio': 'Community student hostel supporting underprivileged scholars.',
            },
        )

        rec3, r3_new = User.objects.get_or_create(
            email='care@karunyashelter.org',
            defaults={
                'username': 'karunyashelter',
                'role': User.ROLE_RECIPIENT,
                'is_verified': True,
                'phone': '+91 98555 66778',
            },
        )
        if r3_new:
            rec3.set_password('Recipient@12345')
            rec3.save()
        UserProfile.objects.update_or_create(
            user=rec3,
            defaults={
                'full_name': 'Anitha Joseph',
                'organization_name': 'Karunya Care Home',
                'entity_type': 'ngo',
                'city': 'Kochi',
                'address': 'Changampuzha Park Road, Edappally, Kochi, Kerala',
                'latitude': 10.0226,
                'longitude': 76.3069,
                'people_count': 30,
                'bio': 'Senior care & community shelter serving 30 residents daily.',
            },
        )

        # 4. Volunteer
        vol1, v1_new = User.objects.get_or_create(
            email='volunteer@foodbridge.org',
            defaults={
                'username': 'vishnu_volunteer',
                'role': User.ROLE_VOLUNTEER,
                'is_verified': True,
                'phone': '+91 98666 77889',
            },
        )
        if v1_new:
            vol1.set_password('Volunteer@12345')
            vol1.save()
        UserProfile.objects.update_or_create(
            user=vol1,
            defaults={
                'full_name': 'Vishnu Menon',
                'organization_name': 'Kochi Food Rescue Volunteers',
                'entity_type': 'individual',
                'city': 'Kochi',
                'address': 'Kaloor Junction, Kochi, Kerala',
                'latitude': 9.9950,
                'longitude': 76.2920,
                'bio': 'Volunteer rider helping deliver surplus food safely across Ernakulam.',
            },
        )

        # Verifications
        OrganizationVerification.objects.filter(
            user=rec1, registration_number='NGO-KA-2021-8841'
        ).update(
            registration_number='NGO-KL-2021-8841',
            address='Civil Line Road, Kakkanad, Kochi, Kerala',
        )
        OrganizationVerification.objects.filter(
            user=rec2, registration_number='HST-KA-2024-1192'
        ).update(
            registration_number='HST-KL-2024-1192',
            contact_person='Rohan Varghese',
            address='University Road, Kalamassery, Kochi, Kerala',
        )

        OrganizationVerification.objects.get_or_create(
            user=rec1,
            registration_number='NGO-KL-2021-8841',
            defaults={
                'organization_name': 'Hope Haven Orphanage',
                'organization_type': 'orphanage',
                'contact_person': 'Meera Krishnan',
                'address': 'Civil Line Road, Kakkanad, Kochi, Kerala',
                'document_url': 'https://example.org/docs/hopehaven-cert.pdf',
                'status': OrganizationVerification.STATUS_APPROVED,
                'reviewed_by': admin_user,
                'reviewed_at': now - timedelta(days=5),
                'admin_notes': 'Verified state trust registration.',
            },
        )
        OrganizationVerification.objects.get_or_create(
            user=rec2,
            registration_number='HST-KL-2024-1192',
            defaults={
                'organization_name': 'Sunrise Youth Hostel',
                'organization_type': 'hostel',
                'contact_person': 'Rohan Varghese',
                'address': 'University Road, Kalamassery, Kochi, Kerala',
                'document_url': 'https://example.org/docs/sunrise-hostel-reg.pdf',
                'status': OrganizationVerification.STATUS_PENDING,
            },
        )

        # 4. Food Listings (only create if none exist yet)
        if FoodListing.objects.count() == 0:
            l1 = FoodListing.objects.create(
                donor=donor1,
                title='Fresh Veg Biryani & Raita Packs',
                description='Hygienically packed fragrant vegetable dum biryani prepared for a corporate lunch with surplus untouched portions.',
                dietary_type='veg',
                category='cooked_meals',
                total_quantity=80,
                available_quantity=80,
                unit='meals',
                prepared_at=now - timedelta(hours=1),
                expires_at=now + timedelta(hours=8),
                pickup_address='12th Cross, Panampilly Nagar, Kochi, Kerala',
                city='Kochi',
                latitude=9.9636,
                longitude=76.2954,
                pickup_instructions='Ask for Kitchen Lead Aarav at the side service counter.',
            )
            FoodImage.objects.create(
                listing=l1,
                image_url='https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80',
                is_primary=True,
            )

            l2 = FoodListing.objects.create(
                donor=donor2,
                title='Assorted Artisan Breads & Croissants',
                description='Freshly baked multigrain loaves, dinner rolls, and butter croissants from morning catering batch.',
                dietary_type='veg',
                category='bakery',
                total_quantity=45,
                available_quantity=45,
                unit='packs',
                prepared_at=now - timedelta(hours=3),
                expires_at=now + timedelta(hours=16),
                pickup_address='Edappally Bypass Road, Kochi, Kerala',
                city='Kochi',
                latitude=10.0261,
                longitude=76.3125,
                pickup_instructions='Pickup from bakery dispatch bay before 9 PM.',
            )
            FoodImage.objects.create(
                listing=l2,
                image_url='https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80',
                is_primary=True,
            )

            l3 = FoodListing.objects.create(
                donor=donor2,
                title='Grilled Chicken & Herb Rice Bowls',
                description='Sealed individual meal bowls from an afternoon conference. Stored at safe temperature.',
                dietary_type='non_veg',
                category='cooked_meals',
                total_quantity=60,
                available_quantity=60,
                unit='meals',
                prepared_at=now - timedelta(hours=1),
                expires_at=now + timedelta(hours=6),
                pickup_address='Kaloor International Stadium Gate 2, Kochi, Kerala',
                city='Kochi',
                latitude=9.9973,
                longitude=76.3016,
                pickup_instructions='Bring insulated crates if possible.',
            )
            FoodImage.objects.create(
                listing=l3,
                image_url='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
                is_primary=True,
            )

            l4 = FoodListing.objects.create(
                donor=donor1,
                title='Organic Seasonal Fruits & Vegetable Crates',
                description='Surplus farm-fresh apples, bananas, tomatoes, and carrots ready for community kitchens.',
                dietary_type='veg',
                category='produce',
                total_quantity=35,
                available_quantity=35,
                unit='kg',
                prepared_at=now - timedelta(hours=2),
                expires_at=now + timedelta(hours=30),
                pickup_address='Marine Drive Walkway, Ernakulam, Kochi, Kerala',
                city='Kochi',
                latitude=9.9788,
                longitude=76.2764,
                pickup_instructions='Cold storage room pickup.',
            )
            FoodImage.objects.create(
                listing=l4,
                image_url='https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=900&q=80',
                is_primary=True,
            )

            # Historical completed donation + feedback
            l5 = FoodListing.objects.create(
                donor=donor1,
                title='South Indian Thali Meal Boxes',
                description='Warm sambar rice, chapatis, and sabzi meal boxes.',
                dietary_type='veg',
                category='cooked_meals',
                total_quantity=100,
                available_quantity=60,
                unit='meals',
                prepared_at=now - timedelta(days=2),
                expires_at=now - timedelta(days=1),
                pickup_address='12th Cross, Panampilly Nagar, Kochi, Kerala',
                city='Kochi',
                latitude=9.9636,
                longitude=76.2954,
                status=FoodListing.STATUS_EXPIRED,
            )
            FoodImage.objects.create(
                listing=l5,
                image_url='https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80',
                is_primary=True,
            )

            completed_req = FoodRequest.objects.create(
                listing=l5,
                recipient=rec1,
                requested_quantity=40,
                status=FoodRequest.STATUS_COMPLETED,
                message='Requesting 40 meals for evening dinner at Hope Haven.',
                donor_note='Ready at 6 PM sharp!',
                pickup_code='FB-7319',
                approved_at=now - timedelta(days=2, hours=2),
                completed_at=now - timedelta(days=2),
            )
            DonationFeedback.objects.create(
                food_request=completed_req,
                donor=donor1,
                recipient=rec1,
                rating=5,
                food_quality_rating=5,
                comment='Fresh, warm, and very well packed. The children loved the meal!',
            )
            Notification.objects.create(
                user=donor1,
                title='Donation Completed',
                message='40 meals of South Indian Thali Meal Boxes were collected by Hope Haven Orphanage.',
                notification_type='pickup_completed',
                related_request=completed_req,
                related_listing=l5,
            )
            Complaint.objects.get_or_create(
                reporter=rec2,
                subject='Need verification badge expedited for weekend meal pickup',
                defaults={
                    'category': 'platform',
                    'description': 'We submitted our hostel registration document yesterday and hope to be verified before Saturday.',
                    'status': Complaint.STATUS_OPEN,
                },
            )

        else:
            listing_updates = {
                'Fresh Veg Biryani & Raita Packs': {
                    'pickup_address': '12th Cross, Panampilly Nagar, Kochi, Kerala',
                    'city': 'Kochi',
                    'latitude': 9.9636,
                    'longitude': 76.2954,
                },
                'Assorted Artisan Breads & Croissants': {
                    'pickup_address': 'Edappally Bypass Road, Kochi, Kerala',
                    'city': 'Kochi',
                    'latitude': 10.0261,
                    'longitude': 76.3125,
                },
                'Grilled Chicken & Herb Rice Bowls': {
                    'pickup_address': 'Kaloor International Stadium Gate 2, Kochi, Kerala',
                    'city': 'Kochi',
                    'latitude': 9.9973,
                    'longitude': 76.3016,
                },
                'Organic Seasonal Fruits & Vegetable Crates': {
                    'pickup_address': 'Marine Drive Walkway, Ernakulam, Kochi, Kerala',
                    'city': 'Kochi',
                    'latitude': 9.9788,
                    'longitude': 76.2764,
                },
                'South Indian Thali Meal Boxes': {
                    'pickup_address': '12th Cross, Panampilly Nagar, Kochi, Kerala',
                    'city': 'Kochi',
                    'latitude': 9.9636,
                    'longitude': 76.2954,
                },
            }
            for title, fields in listing_updates.items():
                FoodListing.objects.filter(title=title).update(**fields)

        self.stdout.write(self.style.SUCCESS('Food Bridge sample data seeded successfully.'))
