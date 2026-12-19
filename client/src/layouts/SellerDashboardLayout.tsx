import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Send,
  Settings,
  Star,
  User as UserIcon,
  X
} from 'lucide-react';
import { notificationsApi } from '@/api/services';
import { NotificationBellDropdown } from '@/components/NotificationBellDropdown';
import { BrandLogo, ThemeToggle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { cn, resolveAssetUrl } from '@/lib/utils';

const SELLER_NAV = [
  { label: 'Overview', to: '/dashboard/seller', icon: LayoutDashboard, end: true },
  { label: 'My Properties', to: '/dashboard/seller/properties', icon: Building2, end: true },
  { label: 'Add Property', to: '/dashboard/seller/properties/new', icon: PlusCircle, end: true },
  { label: 'My Listings', to: '/dashboard/seller/listings', icon: ClipboardList, end: true },
  { label: 'Inquiries', to: '/dashboard/seller/inquiries', icon: Send, end: true },
  { label: 'Messages', to: '/dashboard/seller/messages', icon: MessageSquare, end: true },
  { label: 'Reviews', to: '/dashboard/seller/reviews', icon: Star, end: true },
  { label: 'Analytics', to: '/dashboard/seller/analytics', icon: BarChart3, end: true },
  { label: 'Notifications', to: '/dashboard/seller/notifications', icon: Bell, end: true },
  { label: 'My Profile', to: '/dashboard/seller/profile', icon: UserIcon, end: true },
  { label: 'Settings', to: '/dashboard/seller/settings', icon: Settings, end: true },
  { label: 'Public Site', to: '/properties', icon: Compass, end: false }
];

export function SellerDashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadCount,
    refetchInterval: 60_000
  });

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderNav = (onClick?: () => void) => (
    <nav className="space-y-1">
      {SELLER_NAV.map((item) => {
        const Icon = item.icon;
        const isNotif = item.label === 'Notifications';
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClick}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
                isActive
                  ? 'bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                  : 'text-ink-muted hover:bg-cream hover:text-ink'
              )
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4" />
              {item.label}
            </span>
            {isNotif && unreadCount > 0 && (
              <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-ivory text-ink">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-stone-border bg-sand p-5 lg:flex">
        <div className="space-y-7">
          <BrandLogo />
          <div>
            <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
              Seller Studio
            </p>
            {renderNav()}
          </div>
        </div>

        <div className="mt-6 space-y-3 border-t border-stone-border pt-4">
          <Link to="/dashboard/seller/profile" className="flex items-center gap-3 rounded-xl p-2 hover:bg-cream">
            {user?.avatar ? (
              <img src={resolveAssetUrl(user.avatar) ?? ''} alt={user.name} className="h-9 w-9 rounded-full object-cover ring-1 ring-gold/40" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-soft text-sm font-bold text-earth-deep">
                {user?.name?.charAt(0).toUpperCase() ?? 'S'}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-xs text-ink-muted">SELLER</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-ink-muted hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/30 dark:hover:text-red-300"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col justify-between overflow-y-auto bg-sand p-5 shadow-elevated">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <BrandLogo />
                <button type="button" onClick={() => setSidebarOpen(false)} className="rounded-full p-1.5 hover:bg-cream">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNav(() => setSidebarOpen(false))}
            </div>
            <button type="button" onClick={handleLogout} className="mt-4 flex items-center gap-2 border-t border-stone-border px-3 pt-4 text-sm font-medium text-red-700">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stone-border bg-ivory/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSidebarOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-border bg-sand lg:hidden">
              <Menu className="h-4 w-4" />
            </button>
            <p className="text-sm text-ink-muted">
              Seller Studio · <span className="font-semibold text-ink">{user?.name}</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/dashboard/seller/properties/new" className="hidden rounded-full bg-gold px-4 py-2 text-xs font-semibold text-white transition hover:bg-gold-hover sm:inline-flex">
              + New Property
            </Link>
            <NotificationBellDropdown notificationsPath="/dashboard/seller/notifications" />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
