import { Outlet } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { Footer } from '../components/Footer'

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF7] text-[#1E293B]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
