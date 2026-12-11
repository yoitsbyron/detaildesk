import { useLocation } from 'react-router-dom'
import NotificationBell from './NotificationBell'

const pageTitles = {
  '/dashboard': { title: 'Dashboard',  sub: 'Welcome back! Here\'s what\'s happening today.' },
  '/estimates': { title: 'Estimates',  sub: 'Create and manage your service quotes.' },
  '/bookings':  { title: 'Bookings',   sub: 'Manage your schedule and appointments.' },
  '/clients':   { title: 'Clients',    sub: 'View and manage your customer records.' },
  '/settings':  { title: 'Settings',   sub: 'Configure your account and preferences.' },
  '/employees': { title: 'Employees',  sub: 'Your team, their pay and who worked which job.' },
  '/expenses':  { title: 'Expenses',   sub: 'Track your business costs and calculate net profit.' },
  '/inventory': { title: 'Inventory',  sub: 'Track your supplies and get low stock alerts.' },
  '/upgrade':   { title: 'Upgrade',    sub: 'Unlock everything DetailDesk has to offer.' },
}

export default function Header() {
  const { pathname } = useLocation()
  const { title, sub } = pageTitles[pathname] ?? { title: 'DetailDesk', sub: '' }

  return (
    <header className="flex items-center justify-between border-b border-line bg-canvas px-4 md:px-8 py-4 md:py-5 shrink-0">
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {sub && <p className="mt-0.5 text-xs md:text-sm text-ink-2 hidden md:block">{sub}</p>}
      </div>
      <NotificationBell />
    </header>
  )
}
