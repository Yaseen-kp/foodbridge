import { useEffect, useRef } from 'react'
import L from 'leaflet'

function makePinIcon(color = '#166534', label = '') {
  return L.divIcon({
    className: 'fb-custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${color};color:#fff;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);font-weight:700;font-size:11px;">${label}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  })
}

export function NearbyDonationsMap({
  listings = [],
  userLocation = null,
  radiusKm = null,
  onSelectListing = null,
  height = '380px',
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const initialCenter = userLocation
      ? [userLocation.lat, userLocation.lng]
      : listings.length
        ? [Number(listings[0].latitude), Number(listings[0].longitude)]
        : [9.9816, 76.2999]

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 12,
      scrollWheelZoom: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })
    observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()
    const bounds = []

    if (userLocation?.lat != null && userLocation?.lng != null) {
      const userCoords = [Number(userLocation.lat), Number(userLocation.lng)]
      bounds.push(userCoords)
      L.marker(userCoords, { icon: makePinIcon('#F59E0B', 'YOU') })
        .bindPopup('<strong>Your Location</strong>')
        .addTo(group)

      if (radiusKm && Number(radiusKm) > 0) {
        L.circle(userCoords, {
          radius: Number(radiusKm) * 1000,
          color: '#22C55E',
          fillColor: '#22C55E',
          fillOpacity: 0.08,
          weight: 1.5,
        }).addTo(group)
      }
    }

    listings.forEach((item) => {
      const lat = Number(item.latitude)
      const lng = Number(item.longitude)
      if (Number.isNaN(lat) || Number.isNaN(lng)) return

      bounds.push([lat, lng])
      const pinColor = item.dietary_type === 'veg' ? '#166534' : '#be123c'
      const marker = L.marker([lat, lng], {
        icon: makePinIcon(pinColor, `${item.available_quantity}`),
      })

      const distLine =
        item.distance_km != null ? `<div style="color:#166534;font-weight:600;margin-top:2px;">${item.distance_km} km away</div>` : ''
      const popupEl = document.createElement('div')
      popupEl.style.minWidth = '190px'
      popupEl.innerHTML = `
        <div style="font-weight:700;font-size:13px;color:#1E293B;margin-bottom:4px;">${item.title}</div>
        <div style="font-size:12px;color:#475569;">${item.available_quantity} ${item.unit} available</div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">${item.pickup_address}</div>
        ${distLine}
      `
      if (onSelectListing) {
        const btn = document.createElement('button')
        btn.textContent = 'View & Request'
        btn.style.cssText =
          'margin-top:8px;width:100%;padding:6px 10px;border-radius:8px;background:#166534;color:#fff;font-size:12px;font-weight:600;border:none;cursor:pointer;'
        btn.onclick = () => onSelectListing(item)
        popupEl.appendChild(btn)
      }

      marker.bindPopup(popupEl).addTo(group)
    })

    if (bounds.length === 1) {
      map.setView(bounds[0], 13)
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 })
    }
  }, [listings, userLocation, radiusKm, onSelectListing])

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-2xl border border-emerald-100 shadow-sm overflow-hidden"
    />
  )
}

export function LocationPickerMap({ latitude, longitude, onChange, height = '260px' }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)

  const lat = latitude !== '' && latitude != null ? Number(latitude) : 9.9816
  const lng = longitude !== '' && longitude != null ? Number(longitude) : 76.2999

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 13,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const marker = L.marker([lat, lng], {
      icon: makePinIcon('#166534', 'PIN'),
      draggable: true,
    }).addTo(map)

    marker.on('dragend', () => {
      const pos = marker.getLatLng()
      onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)))
    })

    map.on('click', (e) => {
      const { lat: clickLat, lng: clickLng } = e.latlng
      marker.setLatLng([clickLat, clickLng])
      onChange(Number(clickLat.toFixed(6)), Number(clickLng.toFixed(6)))
    })

    mapRef.current = map
    markerRef.current = marker

    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })
    observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (mapRef.current && markerRef.current && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      markerRef.current.setLatLng([lat, lng])
      mapRef.current.setView([lat, lng], mapRef.current.getZoom())
    }
  }, [lat, lng])

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-xl border border-slate-200 overflow-hidden"
    />
  )
}
