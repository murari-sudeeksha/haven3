import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Building2,
  Compass,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  Star,
  User as UserIcon,
  Users,
  X
} from 'lucide-react';
import { notificationsApi } from '@/api/services';
import { NotificationBellDropdown } from '@/components/NotificationBellDropdown';
import { BrandLogo, ThemeToggle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

const ADMIN_NAV = [
  { label: 'Overview', to: '/dashboard/admin', icon: LayoutDashboard, end: true },
  { label: 'Manage Users', to: '/dashboard/admin/users', icon: Users, end: true },
  { label: 'Manage Listings', to: '/dashboard/admin/listings', icon: Building2, end: true },
  { label: 'Content Moderation', to: '/dashboard/admin/moderation', icon: Flag, end: true },
  { label: 'Manage Reviews', to: '/dashboard/admin/reviews', icon: Star, end: true },
  { label: 'Reports & Analytics', to: '/dashboard/admin/analytics', icon: BarChart3, end: true },
  { label: 'Notifications', to: '/dashboard/admin/notifications', icon: Bell, end: true },
  { label: 'My Profile', to: '/dashboard/admin/profile', icon: UserIcon, end: true },
  { label: 'Settings', to: '/dashboard/admin/settings', icon: Settings, end: true },
  { label: 'Public Site', to: '/properties', icon: Compass, end: false }
];

export function AdminDashboardLayout() {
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
      {ADMIN_NAV.map((item) => {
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
            <p className="mb-3 flex items-center gap-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
              <ShieldAlert className="h-3.5 w-3.5" /> Admin Console
            </p>
            {renderNav()}
          </div>
        </div>
        <div className="space-y-3 border-t border-stone-border pt-4">
          <div className="px-2">
            <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
            <p className="truncate text-xs text-ink-muted">{user?.email}</p>
          </div>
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
              Administration · <span className="font-semibold text-ink">{user?.name}</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <NotificationBellDropdown notificationsPath="/dashboard/admin/notifications" />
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
