from datetime import timedelta
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import OrganizationVerification, User, UserProfile
from apps.donations.models import FoodListing
from apps.requests.models import FoodRequest


class FoodBridgeWorkflowTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='admin_test@foodbridge.org',
            password='Password123!',
            username='admin_test',
        )
        UserProfile.objects.create(user=self.admin, full_name='Admin Test', entity_type='ngo')

    def test_public_admin_registration_blocked(self):
        resp = self.client.post(
            '/api/auth/register/',
            {
                'email': 'hacker@foodbridge.org',
                'password': 'Password123!',
                'role': 'admin',
                'full_name': 'Fake Admin',
                'entity_type': 'individual',
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email='hacker@foodbridge.org').exists())

    def test_full_redistribution_and_quantity_transaction_workflow(self):
        # 1. Register donor & recipient
        donor_resp = self.client.post(
            '/api/auth/register/',
            {
                'email': 'donor1@test.org',
                'password': 'Password123!',
                'role': 'donor',
                'full_name': 'Donor One',
                'organization_name': 'Test Kitchen',
                'entity_type': 'restaurant',
                'city': 'Kochi',
            },
            format='json',
        )
        self.assertEqual(donor_resp.status_code, status.HTTP_201_CREATED)
        donor_token = donor_resp.data['access']

        rec_resp = self.client.post(
            '/api/auth/register/',
            {
                'email': 'rec1@test.org',
                'password': 'Password123!',
                'role': 'recipient',
                'full_name': 'Orphanage Lead',
                'organization_name': 'Bright Future Orphanage',
                'entity_type': 'orphanage',
                'city': 'Kochi',
            },
            format='json',
        )
        self.assertEqual(rec_resp.status_code, status.HTTP_201_CREATED)
        rec_token = rec_resp.data['access']

        now = timezone.now()

        # 2. Donor creates 100 meals listing
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        create_resp = self.client.post(
            '/api/donations/listings/',
            {
                'title': '100 Veg Meals',
                'description': 'Freshly cooked rice and dal',
                'dietary_type': 'veg',
                'category': 'cooked_meals',
                'total_quantity': 100,
                'unit': 'meals',
                'prepared_at': (now - timedelta(hours=1)).isoformat(),
                'expires_at': (now + timedelta(hours=6)).isoformat(),
                'pickup_address': '100 Main St',
                'city': 'Kochi',
                'latitude': '9.981600',
                'longitude': '76.299900',
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        listing_id = create_resp.data['id']
        self.assertEqual(create_resp.data['available_quantity'], 100)

        # 3. Create an expired listing and verify it cannot be requested
        expired_listing = FoodListing.objects.create(
            donor=User.objects.get(email='donor1@test.org'),
            title='Expired Soup',
            description='Old soup',
            dietary_type='veg',
            category='cooked_meals',
            total_quantity=20,
            available_quantity=20,
            unit='meals',
            prepared_at=now - timedelta(hours=10),
            expires_at=now - timedelta(minutes=5),
            pickup_address='Old St',
            latitude='9.981600',
            longitude='76.299900',
        )

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        exp_req = self.client.post(
            '/api/requests/',
            {'listing_id': expired_listing.id, 'requested_quantity': 5},
            format='json',
        )
        self.assertEqual(exp_req.status_code, status.HTTP_400_BAD_REQUEST)

        # 4. Recipient requests 40 meals
        req_resp = self.client.post(
            '/api/requests/',
            {'listing_id': listing_id, 'requested_quantity': 40, 'message': 'Need 40 meals'},
            format='json',
        )
        self.assertEqual(req_resp.status_code, status.HTTP_201_CREATED)
        request_id = req_resp.data['id']

        # 5. Donor approves 40 -> 60 remain
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        approve_resp = self.client.post(
            f'/api/requests/{request_id}/approve/',
            {'donor_note': 'Come by 5 PM'},
            format='json',
        )
        self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
        listing = FoodListing.objects.get(pk=listing_id)
        self.assertEqual(listing.available_quantity, 60)
        self.assertEqual(listing.status, FoodListing.STATUS_PARTIALLY_CLAIMED)

        # 6. Trying to request 70 (>60) must fail
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        over_req = self.client.post(
            '/api/requests/',
            {'listing_id': listing_id, 'requested_quantity': 70},
            format='json',
        )
        self.assertEqual(over_req.status_code, status.HTTP_400_BAD_REQUEST)

        # 7. Complete pickup & submit feedback
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        complete_resp = self.client.post(f'/api/requests/{request_id}/complete/', {}, format='json')
        self.assertEqual(complete_resp.status_code, status.HTTP_200_OK)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        fb_resp = self.client.post(
            '/api/feedback/',
            {
                'food_request': request_id,
                'rating': 5,
                'food_quality_rating': 5,
                'comment': 'Great meals!',
            },
            format='json',
        )
        self.assertEqual(fb_resp.status_code, status.HTTP_201_CREATED)

        # 8. Admin verifies organization & reads overview stats
        ver_resp = self.client.post(
            '/api/accounts/verifications/',
            {
                'organization_name': 'Bright Future Orphanage',
                'organization_type': 'orphanage',
                'registration_number': 'REG-9988',
            },
            format='json',
        )
        self.assertEqual(ver_resp.status_code, status.HTTP_201_CREATED)
        ver_id = ver_resp.data['id']

        admin_login = self.client.post(
            '/api/auth/login/',
            {'email': 'admin_test@foodbridge.org', 'password': 'Password123!'},
            format='json',
        )
        admin_token = admin_login.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_token}')

        rev_resp = self.client.patch(
            f'/api/accounts/admin/verifications/{ver_id}/review/',
            {'status': 'approved', 'admin_notes': 'Verified'},
            format='json',
        )
        self.assertEqual(rev_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(User.objects.get(email='rec1@test.org').is_verified)

        stats_resp = self.client.get('/api/dashboard/admin/overview/')
        self.assertEqual(stats_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_resp.data['requests']['total_quantity_donated'], 40)

        # 9. Test cancellation restores quantity & public stats
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        req2 = self.client.post(
            '/api/requests/',
            {'listing_id': listing_id, 'requested_quantity': 20},
            format='json',
        )
        self.assertEqual(req2.status_code, status.HTTP_201_CREATED)
        req2_id = req2.data['id']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        self.client.post(f'/api/requests/{req2_id}/approve/', {}, format='json')
        self.assertEqual(FoodListing.objects.get(pk=listing_id).available_quantity, 40)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        cancel_resp = self.client.post(f'/api/requests/{req2_id}/cancel/', {}, format='json')
        self.assertEqual(cancel_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(FoodListing.objects.get(pk=listing_id).available_quantity, 60)

        # 10. Test complaint submission & admin resolution + public stats
        comp_resp = self.client.post(
            '/api/complaints/',
            {
                'subject': 'Test Packaging Issue',
                'category': 'food_quality',
                'description': 'Box lid was loose',
                'related_listing': listing_id,
            },
            format='json',
        )
        self.assertEqual(comp_resp.status_code, status.HTTP_201_CREATED)
        comp_id = comp_resp.data['id']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_token}')
        res_comp = self.client.post(
            f'/api/complaints/{comp_id}/respond/',
            {'message': 'Follow-up completed with donor.', 'status': 'resolved'},
            format='json',
        )
        self.assertEqual(res_comp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_comp.data['complaint']['status'], 'resolved')

        self.client.credentials()
        pub_stats = self.client.get('/api/dashboard/public-stats/')
        self.assertEqual(pub_stats.status_code, status.HTTP_200_OK)
        self.assertEqual(pub_stats.data['meals_redistributed'], 40)

        # 11. Test donor-recipient enquiry chat workflow
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        chat_start = self.client.post(
            '/api/requests/chats/start/',
            {'listing_id': listing_id, 'message': 'Are disposable containers included?'},
            format='json',
        )
        self.assertEqual(chat_start.status_code, status.HTTP_200_OK)
        thread_id = chat_start.data['id']
        self.assertEqual(len(chat_start.data['messages']), 1)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        donor_threads = self.client.get('/api/requests/chats/')
        self.assertEqual(donor_threads.status_code, status.HTTP_200_OK)
        self.assertEqual(donor_threads.data['total_unread'], 1)

        reply_resp = self.client.post(
            f'/api/requests/chats/{thread_id}/messages/',
            {'body': 'Yes, everything is packed in sealed food-grade boxes.'},
            format='json',
        )
        self.assertEqual(reply_resp.status_code, status.HTTP_201_CREATED)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        thread_detail = self.client.get(f'/api/requests/chats/{thread_id}/')
        self.assertEqual(thread_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(len(thread_detail.data['messages']), 2)

        # 12. Test nearby eligible recipients matching (people_count <= available_quantity)
        # Current listing_id has 60 available meals.
        # Set rec1 people_count = 45 (eligible <= 60) and create rec_large with 90 (ineligible > 60)
        rec_user = User.objects.get(email='rec1@test.org')
        rec_user.profile.people_count = 45
        rec_user.profile.latitude = '9.990000'
        rec_user.profile.longitude = '76.300000'
        rec_user.profile.save()

        rec_large = User.objects.create_user(
            email='large_orphanage@test.org',
            password='Password123!',
            role='recipient',
            is_verified=True,
        )
        UserProfile.objects.create(
            user=rec_large,
            full_name='Large Orphanage',
            organization_name='Big Care Orphanage',
            entity_type='orphanage',
            city='Kochi',
            people_count=90,
            latitude='9.985000',
            longitude='76.301000',
        )

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        nearby_resp = self.client.get(f'/api/donations/listings/{listing_id}/nearby-recipients/')
        self.assertEqual(nearby_resp.status_code, status.HTTP_200_OK)
        returned_ids = [r['id'] for r in nearby_resp.data['results']]
        self.assertIn(rec_user.id, returned_ids)
        self.assertNotIn(rec_large.id, returned_ids)

        # Trying to inform rec_large (90 > 60) must be blocked
        bad_inform = self.client.post(
            f'/api/donations/listings/{listing_id}/inform-recipient/',
            {'recipient_id': rec_large.id},
            format='json',
        )
        self.assertEqual(bad_inform.status_code, status.HTTP_400_BAD_REQUEST)

        # Informing rec_user (45 <= 60) succeeds
        good_inform = self.client.post(
            f'/api/donations/listings/{listing_id}/inform-recipient/',
            {'recipient_id': rec_user.id, 'message': 'Fresh meals ready for your 45 children!'},
            format='json',
        )
        self.assertEqual(good_inform.status_code, status.HTTP_200_OK)

        # 13. Test Volunteer registration & full delivery lifecycle
        vol_resp = self.client.post(
            '/api/auth/register/',
            {
                'email': 'vol1@test.org',
                'password': 'Password123!',
                'role': 'volunteer',
                'full_name': 'Volunteer Rider',
                'entity_type': 'individual',
                'city': 'Kochi',
                'address': 'Kaloor, Kochi',
            },
            format='json',
        )
        self.assertEqual(vol_resp.status_code, status.HTTP_201_CREATED)
        vol_token = vol_resp.data['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {rec_token}')
        del_req = self.client.post(
            '/api/requests/',
            {
                'listing_id': listing_id,
                'requested_quantity': 25,
                'fulfillment_type': 'delivery',
                'delivery_address': 'Bright Future Orphanage, Kakkanad, Kochi',
            },
            format='json',
        )
        self.assertEqual(del_req.status_code, status.HTTP_201_CREATED)
        del_req_id = del_req.data['id']
        self.assertEqual(del_req.data['delivery_status'], 'awaiting_volunteer')

        # Volunteer sees available delivery & accepts
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {vol_token}')
        avail_del = self.client.get('/api/requests/volunteer/available/')
        self.assertEqual(avail_del.status_code, status.HTTP_200_OK)
        self.assertTrue(any(d['id'] == del_req_id for d in avail_del.data['results']))

        acc_resp = self.client.post(f'/api/requests/volunteer/{del_req_id}/accept/', {}, format='json')
        self.assertEqual(acc_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(acc_resp.data['request']['delivery_status'], 'accepted')

        # Receiving before donor approval must fail
        early_rec = self.client.post(f'/api/requests/volunteer/{del_req_id}/receive/', {}, format='json')
        self.assertEqual(early_rec.status_code, status.HTTP_400_BAD_REQUEST)

        # Donor approves -> remaining 60 - 25 = 35
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {donor_token}')
        self.client.post(f'/api/requests/{del_req_id}/approve/', {}, format='json')

        # Volunteer receives food -> then delivers/places food -> completes request
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {vol_token}')
        rec_food = self.client.post(f'/api/requests/volunteer/{del_req_id}/receive/', {}, format='json')
        self.assertEqual(rec_food.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_food.data['request']['delivery_status'], 'picked_up')

        del_food = self.client.post(f'/api/requests/volunteer/{del_req_id}/deliver/', {}, format='json')
        self.assertEqual(del_food.status_code, status.HTTP_200_OK)
        self.assertEqual(del_food.data['request']['delivery_status'], 'delivered')
        self.assertEqual(del_food.data['request']['status'], 'completed')

    def test_ai_matching_ranking_mandatory_gates_and_admin_approval(self):
        from django.core import mail

        now = timezone.now()
        # Step 1: Donor uploads 100 Non-Veg meals
        donor = User.objects.create_user(
            email='ai_donor@test.org',
            password='Password123!',
            role='donor',
            phone='+919900001111',
            is_verified=True,
        )
        UserProfile.objects.create(
            user=donor,
            full_name='Kochi Grand Kitchen',
            organization_name='Kochi Grand Kitchen',
            entity_type='restaurant',
            city='Kochi',
            latitude='9.981600',
            longitude='76.299900',
        )
        listing = FoodListing.objects.create(
            donor=donor,
            title='100 Chicken Biryani Meals',
            description='Freshly cooked biryani packs',
            dietary_type='non_veg',
            category='cooked_meals',
            total_quantity=100,
            available_quantity=100,
            unit='meals',
            prepared_at=now - timedelta(minutes=30),
            expires_at=now + timedelta(hours=5),
            pickup_address='MG Road, Ernakulam, Kochi',
            city='Kochi',
            latitude='9.981600',
            longitude='76.299900',
        )

        # Incompatible Veg-Only recipient very close (1 km) & critical urgency -> must be disqualified
        veg_only = User.objects.create_user(
            email='vegonly@test.org',
            password='Password123!',
            role='recipient',
            is_verified=True,
        )
        UserProfile.objects.create(
            user=veg_only,
            full_name='Strict Veg Ashram',
            organization_name='Strict Veg Ashram',
            entity_type='orphanage',
            city='Kochi',
            latitude='9.988000',
            longitude='76.302000',
            people_count=80,
            dietary_preference='veg',
            urgency_level='critical',
        )

        # High-priority eligible recipient (~2 km away, critical, 80 meals)
        abc_org = User.objects.create_user(
            email='abc_orphanage@test.org',
            password='Password123!',
            role='recipient',
            phone='+919900002222',
            is_verified=True,
        )
        UserProfile.objects.create(
            user=abc_org,
            full_name='ABC Orphanage Lead',
            organization_name='ABC Orphanage',
            entity_type='orphanage',
            address='Kakkanad, Kochi',
            city='Kochi',
            latitude='9.996000',
            longitude='76.310000',
            people_count=80,
            dietary_preference='both',
            urgency_level='critical',
        )

        # Lower-priority eligible recipient (~12 km away, low urgency, 50 meals)
        hope_org = User.objects.create_user(
            email='hope@test.org',
            password='Password123!',
            role='recipient',
            is_verified=True,
        )
        UserProfile.objects.create(
            user=hope_org,
            full_name='Hope Foundation Lead',
            organization_name='Hope Foundation',
            entity_type='ngo',
            address='Aluva, Kochi',
            city='Kochi',
            latitude='10.090000',
            longitude='76.350000',
            people_count=50,
            dietary_preference='both',
            urgency_level='low',
        )

        # Admin inspects AI Recommendations (Steps 2-5)
        self.client.force_authenticate(user=self.admin)
        rec_resp = self.client.get(
            f'/api/dashboard/admin/ai-recommendations/?listing_id={listing.id}&radius_km=25'
        )
        self.assertEqual(rec_resp.status_code, status.HTTP_200_OK)
        selected = rec_resp.data['selected_result']
        self.assertTrue(selected['donation']['is_complete'])
        self.assertTrue(selected['donation']['is_safe_for_consumption'])

        ranked_names = [r['organization_name'] for r in selected['recommendations']]
        self.assertEqual(ranked_names[0], 'ABC Orphanage')
        self.assertIn('Hope Foundation', ranked_names)
        self.assertNotIn('Strict Veg Ashram', ranked_names)
        self.assertGreater(
            selected['recommendations'][0]['priority_score'],
            selected['recommendations'][1]['priority_score'],
        )

        # Step 5 & 6: Admin approves top match -> Email + Notification sent, 20 meals remain
        mail.outbox.clear()
        approve_resp = self.client.post(
            '/api/dashboard/admin/ai-recommendations/approve/',
            {'listing_id': listing.id, 'recipient_id': abc_org.id, 'allocated_quantity': 80},
            format='json',
        )
        self.assertEqual(approve_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(approve_resp.data['notification_channels']['email_sent'])
        self.assertTrue(approve_resp.data['notification_channels']['in_app'])
        self.assertEqual(len(mail.outbox), 1)

        listing.refresh_from_db()
        self.assertEqual(listing.available_quantity, 20)
        req_id = approve_resp.data['request']['id']

        # Trying to force-approve Veg-Only recipient on Non-Veg listing must fail mandatory gate
        bad_approve = self.client.post(
            '/api/dashboard/admin/ai-recommendations/approve/',
            {'listing_id': listing.id, 'recipient_id': veg_only.id, 'allocated_quantity': 10},
            format='json',
        )
        self.assertEqual(bad_approve.status_code, status.HTTP_400_BAD_REQUEST)

        # Step 6 & 7: Recipient confirms request and confirms delivery
        self.client.force_authenticate(user=abc_org)
        confirm_resp = self.client.post(f'/api/requests/{req_id}/confirm/', {}, format='json')
        self.assertEqual(confirm_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(confirm_resp.data['request']['recipient_confirmed'])

        deliver_resp = self.client.post(f'/api/requests/{req_id}/confirm-delivery/', {}, format='json')
        self.assertEqual(deliver_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(deliver_resp.data['request']['status'], 'completed')

        # Step 7: Admin analytics reflects 80 redistributed meals & waste reduction metrics
        self.client.force_authenticate(user=self.admin)
        ov_resp = self.client.get('/api/dashboard/admin/overview/')
        self.assertEqual(ov_resp.status_code, status.HTTP_200_OK)
        waste = ov_resp.data['waste_reduction']
        self.assertEqual(waste['total_meals_redistributed'], 80)
        self.assertEqual(waste['total_donations_completed'], 1)
        self.assertEqual(waste['total_recipients_served'], 1)
        self.assertGreater(waste['estimated_kg_saved'], 0)
