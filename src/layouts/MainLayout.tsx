import { Outlet } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
// Breadcrumbs intentionally not rendered here

export default function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16">
        <div className="container py-8">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  )
}
