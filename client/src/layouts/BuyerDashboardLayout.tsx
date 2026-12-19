import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Compass,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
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

const SIDEBAR_ITEMS = [
  { label: 'Overview', to: '/dashboard/buyer', icon: LayoutDashboard, end: true },
  { label: 'Explore Properties', to: '/properties', icon: Compass, end: false },
  { label: 'My Favorites', to: '/dashboard/buyer/favorites', icon: Heart, end: false },
  { label: 'My Inquiries', to: '/dashboard/buyer/inquiries', icon: Send, end: false },
  { label: 'Messages', to: '/dashboard/buyer/messages', icon: MessageSquare, end: false },
  { label: 'My Reviews', to: '/dashboard/buyer/reviews', icon: Star, end: false },
  { label: 'Notifications', to: '/dashboard/buyer/notifications', icon: Bell, end: false },
  { label: 'My Profile', to: '/dashboard/buyer/profile', icon: UserIcon, end: false },
  { label: 'Settings', to: '/dashboard/buyer/settings', icon: Settings, end: false }
];

export function BuyerDashboardLayout() {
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

  const renderNav = (onItemClick?: () => void) => (
    <nav className="space-y-1">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const isNotif = item.label === 'Notifications';
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onItemClick}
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
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-stone-border bg-sand p-5 lg:flex">
        <div className="space-y-8">
          <BrandLogo />
          <div>
            <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-muted">
              Buyer Workspace
            </p>
            {renderNav()}
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-border pt-4">
          <Link
            to="/dashboard/buyer/profile"
            className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-cream"
          >
            {user?.avatar ? (
              <img
                src={resolveAssetUrl(user.avatar) ?? ''}
                alt={user.name}
                className="h-9 w-9 rounded-full object-cover ring-1 ring-gold/40"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-soft text-sm font-bold text-earth-deep">
                {user?.name?.charAt(0).toUpperCase() ?? 'B'}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-xs text-ink-muted">{user?.role}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-ink-muted transition hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/30 dark:hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col justify-between bg-sand p-5 shadow-elevated">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <BrandLogo />
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-full p-1.5 hover:bg-cream"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNav(() => setSidebarOpen(false))}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl border-t border-stone-border px-3.5 pt-4 text-sm font-medium text-red-700 dark:text-red-400"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stone-border bg-ivory/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-border bg-sand lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <p className="text-sm font-medium text-ink-muted">
              Welcome back, <span className="font-semibold text-ink">{user?.name?.split(' ')[0]}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBellDropdown notificationsPath="/dashboard/buyer/notifications" />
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
