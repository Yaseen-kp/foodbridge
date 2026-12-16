import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { LocateFixed, Map as MapIcon, LayoutGrid, Search, SlidersHorizontal } from 'lucide-react'
import { FoodCard } from '../components/FoodCard'
import { FoodDetailModal } from '../components/FoodDetailModal'
import { NearbyDonationsMap } from '../components/LeafletMap'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { donationService } from '../services/donationService'

export function AvailableFoodPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedListing, setSelectedListing] = useState(null)

  const [search, setSearch] = useState('')
  const [dietaryType, setDietaryType] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [sort, setSort] = useState('newest')
  const [radiusKm, setRadiusKm] = useState('')
  const [userLocation, setUserLocation] = useState(null)
  const [viewMode, setViewMode] = useState('split') // 'grid' | 'split' | 'map'

  const fetchListings = useCallback(async () => {
    setLoading(true)
    try {
      const params = { sort }
      if (search.trim()) params.search = search.trim()
      if (dietaryType) params.dietary_type = dietaryType
      if (category) params.category = category
      if (city.trim()) params.city = city.trim()
      if (userLocation) {
        params.lat = userLocation.lat
        params.lng = userLocation.lng
        if (radiusKm) params.radius_km = radiusKm
      }
      const data = await donationService.getListings(params)
      setListings(data.results || [])
    } catch {
      showToast('Failed to load food listings.', 'error')
    } finally {
      setLoading(false)
    }
  }, [search, dietaryType, category, city, sort, radiusKm, userLocation, showToast])

  useEffect(() => {
    if (user?.role === 'donor') return
    fetchListings()
  }, [fetchListings, user?.role])

  if (user?.role === 'donor') {
    return <Navigate to="/dashboard/donor" replace />
  }

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        })
        setSort('nearest')
        showToast('Location detected! Sorting by nearest donations.')
      },
      () => {
        showToast('Unable to access GPS location. You can still search by city.', 'info')
      }
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
            Live Redistribution Marketplace
          </span>
          <h1 className="mt-1 text-3xl font-extrabold text-[#1E293B]">Available Surplus Food</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse verified surplus food near you. Expired listings are automatically hidden.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-[#166534] hover:bg-emerald-50 cursor-pointer"
          >
            <LocateFixed className="h-4 w-4" />
            {userLocation ? 'Update My GPS' : 'Use My Location'}
          </button>
          <div className="inline-flex w-full sm:w-auto rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: 'split', label: 'Split', icon: SlidersHorizontal },
              { id: 'grid', label: 'Grid', icon: LayoutGrid },
              { id: 'map', label: 'Map', icon: MapIcon },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`flex-1 sm:flex-initial inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === tab.id
                      ? 'bg-[#166534] text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2 relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search food, donor, or area..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
          />
        </div>

        <select
          value={dietaryType}
          onChange={(e) => setDietaryType(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
        >
          <option value="">All Dietary Types</option>
          <option value="veg">Vegetarian Only</option>
          <option value="non_veg">Non-Vegetarian</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
        >
          <option value="">All Categories</option>
          <option value="cooked_meals">Cooked Meals</option>
          <option value="bakery">Bakery & Bread</option>
          <option value="produce">Fruits & Vegetables</option>
          <option value="packaged">Packaged Food</option>
          <option value="beverages">Beverages</option>
          <option value="dairy">Dairy & Desserts</option>
          <option value="other">Other</option>
        </select>

        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Filter by city..."
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
        />

        <div className="flex gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
          >
            <option value="newest">Newest</option>
            <option value="expiring">Expiring Soon</option>
            <option value="quantity">Most Quantity</option>
            {userLocation && <option value="nearest">Nearest First</option>}
          </select>
          {userLocation && (
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-[#166534] focus:outline-none"
            >
              <option value="">Any km</option>
              <option value="5">5 km</option>
              <option value="10">10 km</option>
              <option value="25">25 km</option>
              <option value="50">50 km</option>
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Searching nearby surplus food..." />
      ) : listings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-700">No matching food listings found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your filters or expanding your search radius.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {(viewMode === 'split' || viewMode === 'map') && (
            <NearbyDonationsMap
              listings={listings}
              userLocation={userLocation}
              radiusKm={radiusKm}
              onSelectListing={setSelectedListing}
              height={
                viewMode === 'map'
                  ? 'clamp(320px, 60vh, 560px)'
                  : 'clamp(250px, 38vh, 360px)'
              }
            />
          )}

          {viewMode !== 'map' && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((item) => (
                <FoodCard key={item.id} listing={item} onSelect={setSelectedListing} />
              ))}
            </div>
          )}
        </div>
      )}

      {selectedListing && (
        <FoodDetailModal
          listing={selectedListing}
          onClose={() => setSelectedListing(null)}
          onRequested={fetchListings}
        />
      )}
    </div>
  )
}
