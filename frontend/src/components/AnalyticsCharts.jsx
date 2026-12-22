import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const PALETTE = ['#166534', '#22C55E', '#F59E0B', '#0EA5E9', '#8B5CF6', '#EC4899', '#64748B']

export function AnalyticsCharts({ overview }) {
  const waste = overview?.waste_reduction || {}
  const trend = waste.redistribution_trend || []
  const byCategory = waste.meals_by_category || []
  const byDietary = waste.meals_by_dietary || []
  const listingsByStatus = overview?.listings?.by_status || {}
  const requestsByStatus = overview?.requests?.by_status || {}

  const trendData = {
    labels: trend.length ? trend.map((d) => d.date) : ['No completed data yet'],
    datasets: [
      {
        label: 'Meals Redistributed',
        data: trend.length ? trend.map((d) => d.meals_redistributed) : [0],
        borderColor: '#166534',
        backgroundColor: 'rgba(34, 197, 94, 0.2)',
        fill: true,
        tension: 0.35,
      },
      {
        label: 'Donations Completed',
        data: trend.length ? trend.map((d) => d.donations_completed) : [0],
        borderColor: '#F59E0B',
        backgroundColor: 'rgba(245, 158, 11, 0.2)',
        tension: 0.35,
      },
    ],
  }

  const categoryData = {
    labels: byCategory.length
      ? byCategory.map((c) => (c.listing__category || 'other').replace(/_/g, ' '))
      : ['No redistributed categories yet'],
    datasets: [
      {
        data: byCategory.length ? byCategory.map((c) => c.total_meals) : [1],
        backgroundColor: byCategory.length ? PALETTE.slice(0, byCategory.length) : ['#E2E8F0'],
        borderWidth: 2,
        borderColor: '#FFFFFF',
      },
    ],
  }

  const statusLabels = Array.from(
    new Set([...Object.keys(listingsByStatus), ...Object.keys(requestsByStatus)])
  )
  const statusBarData = {
    labels: statusLabels.length
      ? statusLabels.map((s) => s.replace(/_/g, ' '))
      : ['available', 'completed'],
    datasets: [
      {
        label: 'Listings',
        data: statusLabels.length ? statusLabels.map((s) => listingsByStatus[s] || 0) : [0, 0],
        backgroundColor: '#22C55E',
        borderRadius: 6,
      },
      {
        label: 'Requests',
        data: statusLabels.length ? statusLabels.map((s) => requestsByStatus[s] || 0) : [0, 0],
        backgroundColor: '#166534',
        borderRadius: 6,
      },
    ],
  }

  const dietaryData = {
    labels: ['Veg Meals', 'Non-Veg Meals'],
    datasets: [
      {
        label: 'Redistributed Quantity',
        data: [
          byDietary.find((d) => d.listing__dietary_type === 'veg')?.total_meals || 0,
          byDietary.find((d) => d.listing__dietary_type === 'non_veg')?.total_meals || 0,
        ],
        backgroundColor: ['#22C55E', '#F43F5E'],
        borderRadius: 8,
      },
    ],
  }

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { boxWidth: 12, font: { size: 11 } },
      },
    },
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
        <h3 className="text-sm font-bold text-[#1E293B]">
          Meals Redistributed &amp; Completed Donations Trend
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Live MySQL trend updated automatically after every confirmed delivery.
        </p>
        <div className="mt-4 h-64">
          <Line data={trendData} options={commonOptions} />
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
        <h3 className="text-sm font-bold text-[#1E293B]">
          Food Waste Saved by Category
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {waste.estimated_kg_saved ?? 0} kg food rescued • {waste.co2_prevented_kg ?? 0} kg CO2e prevented
        </p>
        <div className="mt-4 h-64">
          <Doughnut data={categoryData} options={commonOptions} />
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
        <h3 className="text-sm font-bold text-[#1E293B]">
          Listing &amp; Request Lifecycle Distribution
        </h3>
        <div className="mt-4 h-64">
          <Bar data={statusBarData} options={commonOptions} />
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
        <h3 className="text-sm font-bold text-[#1E293B]">
          Redistributed Meals by Dietary Split
        </h3>
        <div className="mt-4 h-64">
          <Bar data={dietaryData} options={commonOptions} />
        </div>
      </div>
    </div>
  )
}
