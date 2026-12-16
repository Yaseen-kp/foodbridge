import requests as http_requests
from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsDonor
from apps.requests.models import FoodRequest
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
