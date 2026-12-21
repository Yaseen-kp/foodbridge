import requests as http_requests
from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsDonor
from apps.notifications.models import Notification
from apps.notifications.services import create_notification
from apps.requests.models import EnquiryMessage, EnquiryThread, FoodRequest
from .models import FoodImage, FoodListing
from .serializers import FoodImageSerializer, FoodListingSerializer
from .services import expire_stale_listings, haversine_km, upload_food_image_to_cloudinary


def _attach_images(listing, request):
    """Persist uploaded image files (Cloudinary or local) and optional image URLs."""
    files = request.FILES.getlist('images') or request.FILES.getlist('image_files')
    has_primary = listing.images.filter(is_primary=True).exists()

    for idx, file_obj in enumerate(files):
        cloud_url, public_id = upload_food_image_to_cloudinary(file_obj)
        is_primary = not has_primary and idx == 0
        if cloud_url:
            FoodImage.objects.create(
                listing=listing,
                image_url=cloud_url,
                cloudinary_public_id=public_id,
                is_primary=is_primary,
            )
        else:
            file_obj.seek(0)
            FoodImage.objects.create(
                listing=listing,
                image_file=file_obj,
                is_primary=is_primary,
            )
        has_primary = has_primary or is_primary

    image_urls = request.data.get('image_urls', [])
    if isinstance(image_urls, str):
        image_urls = [u.strip() for u in image_urls.split(',') if u.strip()]
    if isinstance(image_urls, list):
        for url in image_urls:
            if isinstance(url, str) and url.strip():
                FoodImage.objects.create(
                    listing=listing,
                    image_url=url.strip(),
                    is_primary=not has_primary,
                )
                has_primary = True


class FoodListingListCreateView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsDonor()]
        return [permissions.AllowAny()]

    def get(self, request):
        expire_stale_listings()
        qs = FoodListing.objects.select_related('donor', 'donor__profile').prefetch_related('images')

        if request.user.is_authenticated and request.user.role == 'donor':
            qs = qs.filter(donor=request.user)

        include_expired = request.query_params.get('include_expired') == 'true'
        status_param = request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        elif not include_expired:
            qs = qs.filter(
                status__in=[FoodListing.STATUS_AVAILABLE, FoodListing.STATUS_PARTIALLY_CLAIMED],
                available_quantity__gt=0,
                expires_at__gt=timezone.now(),
            )

        dietary = request.query_params.get('dietary_type')
        if dietary:
            qs = qs.filter(dietary_type=dietary)

        category = request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)

        city = request.query_params.get('city')
        if city:
            qs = qs.filter(city__icontains=city)

        search = request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(pickup_address__icontains=search)
                | Q(city__icontains=search)
                | Q(donor__profile__organization_name__icontains=search)
            )

        min_qty = request.query_params.get('min_quantity')
        if min_qty and min_qty.isdigit():
            qs = qs.filter(available_quantity__gte=int(min_qty))

        lat = request.query_params.get('lat')
        lng = request.query_params.get('lng')
        radius_km = request.query_params.get('radius_km')
        sort = request.query_params.get('sort', 'newest')

        listings = list(qs)
        if lat and lng:
            try:
                user_lat = float(lat)
                user_lng = float(lng)
                max_radius = float(radius_km) if radius_km else None
                filtered = []
                for item in listings:
                    dist = haversine_km(user_lat, user_lng, item.latitude, item.longitude)
                    item._distance_km = dist
                    if max_radius is None or dist <= max_radius:
                        filtered.append(item)
                listings = filtered
            except (TypeError, ValueError):
                pass

        if sort == 'nearest' and lat and lng:
            listings.sort(key=lambda x: getattr(x, '_distance_km', 999999))
        elif sort == 'expiring':
            listings.sort(key=lambda x: x.expires_at)
        elif sort == 'quantity':
            listings.sort(key=lambda x: x.available_quantity, reverse=True)
        else:
            listings.sort(key=lambda x: x.created_at, reverse=True)

        serializer = FoodListingSerializer(listings, many=True, context={'request': request})
        return Response({'count': len(listings), 'results': serializer.data})

    @transaction.atomic
    def post(self, request):
        serializer = FoodListingSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        listing = serializer.save(donor=request.user)
        _attach_images(listing, request)
        listing.refresh_from_db()
        return Response(
            FoodListingSerializer(listing, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class FoodListingDetailView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == 'GET':
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def _get_object(self, pk):
        expire_stale_listings()
        try:
            return FoodListing.objects.select_related('donor', 'donor__profile').prefetch_related('images').get(pk=pk)
        except FoodListing.DoesNotExist:
            return None

    def get(self, request, pk):
        listing = self._get_object(pk)
        if not listing:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(FoodListingSerializer(listing, context={'request': request}).data)

    @transaction.atomic
    def patch(self, request, pk):
        listing = self._get_object(pk)
        if not listing:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)
        if listing.donor != request.user and request.user.role != 'admin':
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = FoodListingSerializer(
            listing, data=request.data, partial=True, context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        listing = serializer.save()
        _attach_images(listing, request)
        listing.refresh_from_db()
        return Response(FoodListingSerializer(listing, context={'request': request}).data)

    def put(self, request, pk):
        return self.patch(request, pk)

    def delete(self, request, pk):
        listing = self._get_object(pk)
        if not listing:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)
        if listing.donor != request.user and request.user.role != 'admin':
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        active_approved = listing.requests.filter(status=FoodRequest.STATUS_APPROVED).exists()
        if active_approved:
            return Response(
                {'detail': 'Cannot delete a listing with approved pickups awaiting completion.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        listing.delete()
        return Response({'message': 'Food listing deleted.'}, status=status.HTTP_200_OK)


class MyFoodListingsView(generics.ListAPIView):
    serializer_class = FoodListingSerializer
    permission_classes = [IsDonor]
    pagination_class = None

    def get_queryset(self):
        expire_stale_listings()
        qs = (
            FoodListing.objects.filter(donor=self.request.user)
            .select_related('donor', 'donor__profile')
            .prefetch_related('images')
        )
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs


class FoodImageDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        try:
            image = FoodImage.objects.select_related('listing').get(pk=pk)
        except FoodImage.DoesNotExist:
            return Response({'detail': 'Image not found.'}, status=status.HTTP_404_NOT_FOUND)
        if image.listing.donor != request.user and request.user.role != 'admin':
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        image.delete()
        return Response({'message': 'Image deleted.'})


class DonorHistoryView(APIView):
    permission_classes = [IsDonor]

    def get(self, request):
        expire_stale_listings()
        listings = FoodListing.objects.filter(donor=request.user)
        completed_requests = FoodRequest.objects.filter(
            listing__donor=request.user,
            status=FoodRequest.STATUS_COMPLETED,
        ).select_related('listing', 'recipient', 'recipient__profile', 'feedback')

        total_donated_qty = (
            completed_requests.aggregate(total=Sum('requested_quantity'))['total'] or 0
        )
        history = []
        for req in completed_requests:
            rec_profile = getattr(req.recipient, 'profile', None)
            feedback_obj = getattr(req, 'feedback', None)
            history.append(
                {
                    'id': req.id,
                    'listing_id': req.listing_id,
                    'food_title': req.listing.title,
                    'unit': req.listing.unit,
                    'quantity': req.requested_quantity,
                    'recipient_name': (rec_profile.organization_name or rec_profile.full_name)
                    if rec_profile
                    else req.recipient.username,
                    'recipient_email': req.recipient.email,
                    'completed_at': req.completed_at,
                    'rating': feedback_obj.rating if feedback_obj else None,
                    'feedback_comment': feedback_obj.comment if feedback_obj else '',
                }
            )

        return Response(
            {
                'summary': {
                    'total_listings': listings.count(),
                    'active_listings': listings.filter(
                        status__in=[FoodListing.STATUS_AVAILABLE, FoodListing.STATUS_PARTIALLY_CLAIMED]
                    ).count(),
                    'completed_pickups': completed_requests.count(),
                    'total_quantity_donated': total_donated_qty,
                },
                'history': history,
            }
        )


class ReverseGeocodeView(APIView):
    """Reverse geocode GPS coordinates to a readable street address and city via OpenStreetMap."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lat_raw = request.query_params.get('lat')
        lng_raw = request.query_params.get('lng')
        try:
            lat = float(lat_raw)
            lng = float(lng_raw)
        except (TypeError, ValueError):
            return Response(
                {'detail': 'Valid lat and lng query parameters are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            resp = http_requests.get(
                'https://nominatim.openstreetmap.org/reverse',
                params={'format': 'jsonv2', 'lat': lat, 'lon': lng, 'addressdetails': 1},
                headers={'User-Agent': 'FoodBridge/1.0 (contact@foodbridge.org)'},
                timeout=6,
            )
            resp.raise_for_status()
            payload = resp.json()
        except Exception:
            return Response(
                {'address': '', 'city': '', 'display_name': ''},
                status=status.HTTP_200_OK,
            )

        addr = payload.get('address') or {}
        city = (
            addr.get('city')
            or addr.get('town')
            or addr.get('village')
            or addr.get('municipality')
            or addr.get('suburb')
            or addr.get('state_district')
            or addr.get('county')
            or ''
        )

        road_part = ' '.join(
            p for p in [addr.get('house_number'), addr.get('road')] if p
        ).strip()
        raw_parts = [
            addr.get('amenity') or addr.get('building'),
            road_part,
            addr.get('neighbourhood') or addr.get('quarter') or addr.get('suburb'),
            city,
            addr.get('state'),
            addr.get('postcode'),
        ]
        deduped = []
        for part in raw_parts:
            if part and part not in deduped:
                deduped.append(part)

        formatted_address = ', '.join(deduped) or payload.get('display_name', '')
        return Response(
            {
                'address': formatted_address,
                'city': city,
                'display_name': payload.get('display_name', ''),
            }
        )


class NearbyEligibleRecipientsView(APIView):
    """
    List nearby fixed-resident recipients (orphanages, hostels, NGOs)
    whose people_count <= listing.available_quantity.
    """

    permission_classes = [IsDonor]

    def get(self, request, pk):
        expire_stale_listings()
        try:
            listing = FoodListing.objects.select_related('donor', 'donor__profile').get(pk=pk)
        except FoodListing.DoesNotExist:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)

        if listing.donor_id != request.user.id:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        radius_param = request.query_params.get('radius_km')
        max_radius = None
        if radius_param:
            try:
                max_radius = float(radius_param)
            except (TypeError, ValueError):
                max_radius = None

        recipients = (
            User.objects.filter(
                role=User.ROLE_RECIPIENT,
                is_active=True,
                profile__people_count__isnull=False,
                profile__people_count__gte=1,
                profile__people_count__lte=listing.available_quantity,
            )
            .select_related('profile')
            .distinct()
        )

        entity_filter = request.query_params.get('entity_type')
        if entity_filter:
            recipients = recipients.filter(profile__entity_type=entity_filter)

        notified_ids = set(
            Notification.objects.filter(
                related_listing=listing,
                title__startswith='Surplus Food Available Nearby:',
            ).values_list('user_id', flat=True)
        )

        results = []
        for rec in recipients:
            prof = rec.profile
            dist_km = None
            if prof.latitude is not None and prof.longitude is not None:
                dist_km = haversine_km(
                    listing.latitude,
                    listing.longitude,
                    prof.latitude,
                    prof.longitude,
                )
                if max_radius is not None and dist_km > max_radius:
                    continue
            elif max_radius is not None:
                # If radius filter is active and recipient has no GPS, match by city if available
                if not (
                    listing.city
                    and prof.city
                    and listing.city.strip().lower() == prof.city.strip().lower()
                ):
                    continue

            results.append(
                {
                    'id': rec.id,
                    'full_name': prof.full_name,
                    'organization_name': prof.organization_name or prof.full_name,
                    'entity_type': prof.entity_type,
                    'is_verified': rec.is_verified,
                    'city': prof.city,
                    'address': prof.address,
                    'phone': rec.phone,
                    'people_count': prof.people_count,
                    'latitude': float(prof.latitude) if prof.latitude is not None else None,
                    'longitude': float(prof.longitude) if prof.longitude is not None else None,
                    'distance_km': dist_km,
                    'already_informed': rec.id in notified_ids,
                }
            )

        results.sort(
            key=lambda x: (
                x['distance_km'] is None,
                x['distance_km'] if x['distance_km'] is not None else 999999,
                -x['people_count'],
            )
        )

        return Response(
            {
                'listing': {
                    'id': listing.id,
                    'title': listing.title,
                    'available_quantity': listing.available_quantity,
                    'unit': listing.unit,
                    'status': listing.status,
                    'city': listing.city,
                    'latitude': float(listing.latitude),
                    'longitude': float(listing.longitude),
                },
                'count': len(results),
                'results': results,
            }
        )


class InformRecipientView(APIView):
    """Inform one or more eligible nearby recipients (people_count <= available_quantity)."""

    permission_classes = [IsDonor]

    @transaction.atomic
    def post(self, request, pk):
        expire_stale_listings()
        try:
            listing = FoodListing.objects.select_for_update().select_related(
                'donor', 'donor__profile'
            ).get(pk=pk)
        except FoodListing.DoesNotExist:
            return Response({'detail': 'Food listing not found.'}, status=status.HTTP_404_NOT_FOUND)

        if listing.donor_id != request.user.id:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        if (
            listing.is_expired
            or listing.status in (FoodListing.STATUS_EXPIRED, FoodListing.STATUS_CANCELLED, FoodListing.STATUS_CLAIMED)
            or listing.available_quantity < 1
        ):
            return Response(
                {'detail': 'Cannot inform recipients because this listing is no longer available.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        recipient_ids = request.data.get('recipient_ids')
        if not recipient_ids and request.data.get('recipient_id'):
            recipient_ids = [request.data.get('recipient_id')]

        if not isinstance(recipient_ids, list) or len(recipient_ids) == 0:
            return Response(
                {'detail': 'Provide recipient_id or recipient_ids.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        custom_msg = (request.data.get('message') or '').strip()
        donor_profile = getattr(request.user, 'profile', None)
        donor_name = (
            (donor_profile.organization_name or donor_profile.full_name)
            if donor_profile
            else request.user.username
        )

        informed = []
        for rec_id in recipient_ids:
            try:
                rec = User.objects.select_related('profile').get(
                    pk=rec_id, role=User.ROLE_RECIPIENT, is_active=True
                )
            except (User.DoesNotExist, TypeError, ValueError):
                return Response(
                    {'detail': f'Recipient {rec_id} not found.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            people_count = getattr(getattr(rec, 'profile', None), 'people_count', None)
            if not people_count or people_count < 1:
                return Response(
                    {'detail': 'Recipient does not have a fixed people count set.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if people_count > listing.available_quantity:
                org = rec.profile.organization_name or rec.profile.full_name
                return Response(
                    {
                        'detail': f'Cannot inform {org}: resident count ({people_count}) exceeds available food quantity ({listing.available_quantity} {listing.unit}).'
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            org_name = rec.profile.organization_name or rec.profile.full_name
            note_text = (
                custom_msg
                or f'Hi {org_name}, we have {listing.available_quantity} {listing.unit} of "{listing.title}" available at {listing.pickup_address} — enough for all {people_count} residents. Request on Food Bridge if needed!'
            )

            create_notification(
                user=rec,
                title=f'Surplus Food Available Nearby: {listing.title}',
                message=f'{donor_name}: {note_text}',
                notification_type='system',
                related_listing=listing,
            )

            thread, _ = EnquiryThread.objects.get_or_create(
                listing=listing,
                donor=request.user,
                recipient=rec,
            )
            EnquiryMessage.objects.create(
                thread=thread,
                sender=request.user,
                body=note_text,
            )
            thread.save(update_fields=['updated_at'])
            informed.append({'recipient_id': rec.id, 'organization_name': org_name})

        return Response(
            {
                'message': f'Informed {len(informed)} eligible recipient(s).',
                'informed': informed,
            },
            status=status.HTTP_200_OK,
        )
