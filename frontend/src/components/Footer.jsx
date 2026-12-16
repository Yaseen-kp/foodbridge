import { Link } from 'react-router-dom'
import { Leaf, Mail, MapPin, Phone } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function Footer() {
  const { user } = useAuth()
  const isDonor = user?.role === 'donor'

  return (
    <footer className="border-t border-emerald-100 bg-[#0f3d21] text-emerald-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#22C55E] text-[#0f3d21]">
                <Leaf className="h-5 w-5" />
              </span>
              <span className="text-xl font-extrabold tracking-tight text-white">FOOD BRIDGE</span>
            </div>
            <p className="mt-4 max-w-md text-sm text-emerald-100/80 leading-relaxed">
              Connecting surplus food from restaurants, caterers, event organizers, and households
              with verified orphanages, hostels, NGOs, and community members before it goes to waste.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#22C55E]">Platform</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-emerald-100/80">
              {isDonor ? (
                <li>
                  <Link to="/dashboard/donor" className="hover:text-white transition">
                    My Donations Dashboard
                  </Link>
                </li>
              ) : (
                <li>
                  <Link to="/available-food" className="hover:text-white transition">
                    Available Food
                  </Link>
                </li>
              )}
              <li>
                <Link to="/how-it-works" className="hover:text-white transition">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition">
                  About Us
                </Link>
              </li>
              {!isDonor && (
                <li>
                  <Link to="/register" className="hover:text-white transition">
                    Become a Donor or Recipient
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#22C55E]">Contact</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-emerald-100/80">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#F59E0B]" />
                support@foodbridge.org
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#F59E0B]" />
                +91 484 412 7890
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#F59E0B]" />
                Kochi, Kerala, India
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between border-t border-emerald-800/70 pt-6 text-xs text-emerald-200/70 gap-3">
          <p>&copy; {new Date().getFullYear()} Food Bridge. Reducing waste, nourishing communities.</p>
          <div className="flex gap-5">
            <Link to="/contact" className="hover:text-white">
              Support
            </Link>
            <Link to="/login" className="hover:text-white">
              Account Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
