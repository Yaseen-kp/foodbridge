"""
AI Food Donation Analysis, Geopy Distance Discovery, and Weighted Priority Ranking
Implements Steps 2, 3, and 4 using Python + Pandas + Geopy + Scikit-learn.
"""

from datetime import timedelta
import numpy as np
import pandas as pd
from django.db.models import Max, Q
from django.utils import timezone
from geopy.distance import geodesic
from sklearn.preprocessing import MinMaxScaler

from apps.accounts.models import User
from apps.donations.models import FoodListing
from apps.requests.models import FoodRequest

WEIGHTS = {
    'urgency': 0.40,
    'distance': 0.25,
    'quantity': 0.20,
    'compatibility': 0.15,
}

URGENCY_TIER_SCORES = {
    'critical': 100.0,
    'high': 80.0,
    'medium': 55.0,
    'low': 30.0,
}


def analyze_donation_with_pandas(listing: FoodListing) -> dict:
    """Step 2: Analyze donation completeness, safe window, and recipient requirements using Pandas."""
    now = timezone.now()
    df = pd.DataFrame(
        [
            {
                'id': listing.id,
                'title': (listing.title or '').strip(),
                'description': (listing.description or '').strip(),
                'dietary_type': listing.dietary_type,
                'total_quantity': int(listing.total_quantity or 0),
                'available_quantity': int(listing.available_quantity or 0),
                'unit': listing.unit,
                'prepared_at': listing.prepared_at,
                'expires_at': listing.expires_at,
                'pickup_address': (listing.pickup_address or '').strip(),
                'city': (listing.city or '').strip(),
                'latitude': float(listing.latitude) if listing.latitude is not None else None,
                'longitude': float(listing.longitude) if listing.longitude is not None else None,
                'status': listing.status,
            }
        ]
    )
    row = df.iloc[0]

    checks = {
        'title': bool(row['title']),
        'description': bool(row['description']),
        'dietary_type': row['dietary_type'] in ('veg', 'non_veg'),
        'available_quantity': bool(pd.notna(row['available_quantity']) and row['available_quantity'] > 0),
        'prepared_at': pd.notna(row['prepared_at']),
        'expires_at': pd.notna(row['expires_at']),
        'pickup_address': bool(row['pickup_address']),
        'coordinates': bool(
            pd.notna(row['latitude'])
            and pd.notna(row['longitude'])
            and -90 <= float(row['latitude']) <= 90
            and -180 <= float(row['longitude']) <= 180
        ),
    }

    missing_fields = [field for field, passed in checks.items() if not passed]
    completeness_score = round((sum(checks.values()) / len(checks)) * 100, 1)

    remaining_seconds = (listing.expires_at - now).total_seconds() if listing.expires_at else 0.0
    remaining_minutes = max(round(remaining_seconds / 60.0, 1), 0.0)
    remaining_hours = max(round(remaining_seconds / 3600.0, 2), 0.0)

    is_safe_window = (
        remaining_seconds > 0
        and listing.status in (FoodListing.STATUS_AVAILABLE, FoodListing.STATUS_PARTIALLY_CLAIMED)
        and int(row['available_quantity']) > 0
    )

    if remaining_hours <= 2:
        safety_urgency_label = 'Critical (< 2 hrs safe window)'
    elif remaining_hours <= 6:
        safety_urgency_label = 'High (< 6 hrs safe window)'
    elif remaining_hours <= 12:
        safety_urgency_label = 'Moderate (< 12 hrs safe window)'
    else:
        safety_urgency_label = 'Standard (> 12 hrs safe window)'

    compatible_preferences = (
        ['Vegetarian Only', 'Veg & Non-Veg', 'Flexible']
        if listing.dietary_type == 'veg'
        else ['Veg & Non-Veg', 'Non-Veg Preferred']
    )

    return {
        'listing_id': listing.id,
        'title': listing.title,
        'donor_name': (
            getattr(getattr(listing.donor, 'profile', None), 'organization_name', '')
            or getattr(getattr(listing.donor, 'profile', None), 'full_name', '')
            or listing.donor.username
        ),
        'total_quantity': int(row['total_quantity']),
        'available_quantity': int(row['available_quantity']),
        'unit': listing.unit,
        'dietary_type': listing.dietary_type,
        'dietary_label': listing.get_dietary_type_display(),
        'category': listing.get_category_display(),
        'prepared_at': listing.prepared_at.isoformat() if listing.prepared_at else None,
        'expires_at': listing.expires_at.isoformat() if listing.expires_at else None,
        'pickup_address': listing.pickup_address,
        'city': listing.city,
        'latitude': float(row['latitude']) if pd.notna(row['latitude']) else None,
        'longitude': float(row['longitude']) if pd.notna(row['longitude']) else None,
        'openstreetmap_url': (
            f"https://www.openstreetmap.org/?mlat={listing.latitude}&mlon={listing.longitude}#map=15/{listing.latitude}/{listing.longitude}"
            if pd.notna(row['latitude']) and pd.notna(row['longitude'])
            else ''
        ),
        'status': listing.status,
        'remaining_safe_minutes': remaining_minutes,
        'remaining_safe_hours': remaining_hours,
        'safety_urgency_label': safety_urgency_label,
        'is_safe_for_consumption': is_safe_window,
        'is_complete': len(missing_fields) == 0,
        'completeness_score': completeness_score,
        'missing_fields': missing_fields,
        'suitable_recipient_requirements': {
            'compatible_dietary_preferences': compatible_preferences,
            'max_meals_allocatable': int(row['available_quantity']),
            'ideal_recipient_types': ['Orphanage', 'Hostel', 'NGO', 'Shelter'],
        },
    }


def _compute_urgency_score(urgency_level: str, last_completed_at, remaining_hours: float, has_pending_req: bool) -> float:
    base_tier = URGENCY_TIER_SCORES.get(urgency_level or 'medium', 55.0)

    now = timezone.now()
    if last_completed_at is None:
        recency_score = 95.0
    else:
        days_since = max((now - last_completed_at).total_seconds() / 86400.0, 0.0)
        if days_since >= 14:
            recency_score = 100.0
        elif days_since >= 7:
            recency_score = 80.0
        elif days_since >= 2:
            recency_score = 60.0
        else:
            recency_score = 35.0

    if remaining_hours <= 2:
        deadline_score = 100.0
    elif remaining_hours <= 6:
        deadline_score = 85.0
    elif remaining_hours <= 12:
        deadline_score = 65.0
    else:
        deadline_score = 45.0

    combined = 0.50 * base_tier + 0.25 * recency_score + 0.25 * deadline_score
    if has_pending_req:
        combined = min(100.0, combined + 8.0)
    return round(combined, 1)


def _compute_quantity_score(meals_needed: int, available_quantity: int) -> float:
    if available_quantity <= 0 or meals_needed <= 0:
        return 0.0
    if meals_needed <= available_quantity:
        ratio = meals_needed / float(available_quantity)
        return round(min(100.0, 60.0 + 40.0 * ratio), 1)
    # Recipient needs more than available; partial supply still helps, weighted lower
    coverage = available_quantity / float(meals_needed)
    return round(max(20.0, 70.0 * coverage), 1)


def _compute_compatibility(listing_dietary: str, recipient_pref: str) -> tuple[bool, float, str]:
    """
    Mandatory food dietary compatibility gate + score.
    Returns (is_eligible, score_0_to_100, note).
    """
    pref = recipient_pref or 'both'
    if listing_dietary == 'non_veg' and pref == 'veg':
        return (
            False,
            0.0,
            'Mandatory eligibility failed: Organization accepts Vegetarian food only, but listing is Non-Vegetarian.',
        )
    if listing_dietary == pref:
        return True, 100.0, f'Exact dietary match ({listing_dietary.replace("_", "-")})'
    if pref == 'both':
        return True, 90.0 if listing_dietary == 'veg' else 85.0, 'Organization accepts both Veg & Non-Veg'
    # non_veg preferred receiving veg food
    return True, 65.0, 'Vegetarian meal accepted (Non-Veg preferred)'


def recommend_recipients_for_listing(listing: FoodListing, radius_km: float = 25.0) -> dict:
    """
    Steps 2, 3, and 4 combined:
    - Step 2: Pandas analysis of donation
    - Step 3: Geopy geodesic distance & radius filter
    - Step 4: Mandatory eligibility gates (deadline + dietary compatibility) & weighted scoring
    """
    analysis = analyze_donation_with_pandas(listing)
    available_qty = analysis['available_quantity']
    remaining_minutes = analysis['remaining_safe_minutes']
    remaining_hours = analysis['remaining_safe_hours']

    recipients = list(
        User.objects.filter(role=User.ROLE_RECIPIENT, is_active=True)
        .select_related('profile')
        .annotate(
            last_completed_at=Max(
                'food_requests__completed_at',
                filter=Q(food_requests__status=FoodRequest.STATUS_COMPLETED),
            )
        )
    )

    existing_requests = {
        req.recipient_id: req
        for req in FoodRequest.objects.filter(
            listing=listing,
            status__in=[FoodRequest.STATUS_PENDING, FoodRequest.STATUS_APPROVED, FoodRequest.STATUS_COMPLETED],
        )
    }

    eligible_rows = []
    ineligible_orgs = []

    has_listing_coords = (
        analysis['latitude'] is not None and analysis['longitude'] is not None
    )
    listing_point = (analysis['latitude'], analysis['longitude']) if has_listing_coords else None

    for rec in recipients:
        prof = getattr(rec, 'profile', None)
        if not prof:
            continue

        org_name = prof.organization_name or prof.full_name or rec.username
        meals_needed = int(prof.people_count) if prof.people_count else min(20, max(available_qty, 1))
        pref = getattr(prof, 'dietary_preference', 'both') or 'both'
        urgency_level = getattr(prof, 'urgency_level', 'medium') or 'medium'
        existing_req = existing_requests.get(rec.id)

        # Gate 1A: Safe consumption deadline on the listing itself
        if not analysis['is_safe_for_consumption']:
            ineligible_orgs.append(
                {
                    'recipient_id': rec.id,
                    'organization_name': org_name,
                    'entity_type': prof.entity_type,
                    'reason': 'Mandatory eligibility failed: Listing expired, claimed, or has no remaining safe consumption time.',
                }
            )
            continue

        # Gate 2: Food dietary compatibility (cannot be overridden by high urgency/proximity)
        diet_ok, compat_score, compat_note = _compute_compatibility(listing.dietary_type, pref)
        if not diet_ok:
            ineligible_orgs.append(
                {
                    'recipient_id': rec.id,
                    'organization_name': org_name,
                    'entity_type': prof.entity_type,
                    'reason': compat_note,
                }
            )
            continue

        # Step 3: Geopy geodesic distance calculation
        if not has_listing_coords or prof.latitude is None or prof.longitude is None:
            ineligible_orgs.append(
                {
                    'recipient_id': rec.id,
                    'organization_name': org_name,
                    'entity_type': prof.entity_type,
                    'reason': 'Missing GPS coordinates for Geopy distance calculation.',
                }
            )
            continue

        rec_point = (float(prof.latitude), float(prof.longitude))
        distance_km = round(geodesic(listing_point, rec_point).km, 2)

        if radius_km and distance_km > float(radius_km):
            ineligible_orgs.append(
                {
                    'recipient_id': rec.id,
                    'organization_name': org_name,
                    'entity_type': prof.entity_type,
                    'distance_km': distance_km,
                    'reason': f'Outside {radius_km} km delivery radius ({distance_km} km away).',
                }
            )
            continue

        # Gate 1B: Safe consumption deadline vs estimated transit + handoff buffer
        estimated_transit_min = round(distance_km * 2.5 + 10.0, 1)
        if remaining_minutes < estimated_transit_min:
            ineligible_orgs.append(
                {
                    'recipient_id': rec.id,
                    'organization_name': org_name,
                    'entity_type': prof.entity_type,
                    'distance_km': distance_km,
                    'reason': (
                        f'Mandatory eligibility failed: Safe window ({remaining_minutes:.0f} min left) '
                        f'is shorter than estimated pickup/transit time ({estimated_transit_min:.0f} min).'
                    ),
                }
            )
            continue

        urgency_score = _compute_urgency_score(
            urgency_level=urgency_level,
            last_completed_at=getattr(rec, 'last_completed_at', None),
            remaining_hours=remaining_hours,
            has_pending_req=bool(existing_req and existing_req.status == FoodRequest.STATUS_PENDING),
        )
        effective_radius = max(float(radius_km or 25.0), 1.0)
        distance_score = round(max(0.0, 100.0 * (1.0 - min(distance_km, effective_radius) / effective_radius)), 1)
        quantity_score = _compute_quantity_score(meals_needed, available_qty)
        recommended_allocation = min(meals_needed, available_qty)

        eligible_rows.append(
            {
                'recipient_id': rec.id,
                'organization_name': org_name,
                'full_name': prof.full_name,
                'email': rec.email,
                'phone': rec.phone,
                'entity_type': prof.entity_type,
                'is_verified': rec.is_verified,
                'city': prof.city,
                'address': prof.address,
                'latitude': float(prof.latitude),
                'longitude': float(prof.longitude),
                'openstreetmap_url': f'https://www.openstreetmap.org/?mlat={prof.latitude}&mlon={prof.longitude}#map=15/{prof.latitude}/{prof.longitude}',
                'distance_km': distance_km,
                'estimated_transit_minutes': estimated_transit_min,
                'meals_needed': meals_needed,
                'has_explicit_people_count': bool(prof.people_count),
                'recommended_allocation': recommended_allocation,
                'dietary_preference': pref,
                'urgency_level': urgency_level,
                'urgency_score': urgency_score,
                'distance_score': distance_score,
                'quantity_score': quantity_score,
                'compatibility_score': compat_score,
                'compatibility_note': compat_note,
                'existing_request_id': existing_req.id if existing_req else None,
                'existing_request_status': existing_req.status if existing_req else None,
                'recipient_confirmed': bool(existing_req.recipient_confirmed) if existing_req else False,
            }
        )

    recommendations = []
    if eligible_rows:
        df = pd.DataFrame(eligible_rows)

        # Normalize relative distance advantage with scikit-learn when > 1 candidate exists,
        # blended with absolute radius distance score so scores remain meaningful even for 1-2 candidates.
        if len(df) > 1 and df['distance_km'].nunique() > 1:
            scaler = MinMaxScaler(feature_range=(0, 100))
            inv_dist = (-df['distance_km']).to_numpy().reshape(-1, 1)
            relative_dist = scaler.fit_transform(inv_dist).ravel()
            df['distance_score'] = np.round(0.65 * df['distance_score'] + 0.35 * relative_dist, 1)

        df['priority_score'] = np.round(
            WEIGHTS['urgency'] * df['urgency_score']
            + WEIGHTS['distance'] * df['distance_score']
            + WEIGHTS['quantity'] * df['quantity_score']
            + WEIGHTS['compatibility'] * df['compatibility_score'],
            1,
        )

        # Sort highest priority score first, then nearest distance, then verified orgs
        df = df.sort_values(
            by=['priority_score', 'is_verified', 'distance_km'],
            ascending=[False, False, True],
        ).reset_index(drop=True)

        for idx, rec_row in df.iterrows():
            item = rec_row.to_dict()
            item['rank'] = int(idx + 1)
            reasons = [
                f"{item['distance_km']} km away via Geopy",
                f"Needs {item['meals_needed']} {listing.unit} ({item['recommended_allocation']} allocatable)",
                f"{item['urgency_level'].capitalize()} urgency",
                item['compatibility_note'],
            ]
            if item['is_verified']:
                reasons.append('Verified organization')
            if item['existing_request_status'] == 'pending':
                reasons.append('Already requested this food')
            item['reason'] = ' • '.join(reasons)
            item['weights'] = WEIGHTS
            recommendations.append(item)

    return {
        'donation': analysis,
        'radius_km': float(radius_km),
        'weights': {
            'urgency': 40,
            'distance': 25,
            'quantity_matching': 20,
            'food_compatibility': 15,
        },
        'mandatory_checks': [
            'Safe consumption deadline (> 0 remaining safe time & >= estimated pickup transit)',
            'Dietary food compatibility (Vegetarian-only organizations strictly exclude Non-Veg donations)',
        ],
        'recommended_count': len(recommendations),
        'recommendations': recommendations,
        'ineligible_count': len(ineligible_orgs),
        'ineligible_organizations': ineligible_orgs,
    }
