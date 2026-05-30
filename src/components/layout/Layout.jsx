import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import BottomNav from './BottomNav'
import { NotificationsProvider } from '../../contexts/NotificationsContext'

export default function Layout() {
  return (
    <NotificationsProvider>
      <div className="flex h-screen overflow-hidden bg-dark-base">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto px-4 py-4 md:px-8 md:py-7 pb-20 md:pb-7">
            <div className="animate-fade-in-up">
              <Outlet />
            </div>
          </main>
        </div>
        <BottomNav />
      </div>
    </NotificationsProvider>
  )
}
