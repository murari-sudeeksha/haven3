import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { FloatingAssistant } from '@/components/FloatingAssistant';
import { BrandLogo, Button, ThemeToggle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { cn, getDashboardPathForRole } from '@/lib/utils';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore Properties', to: '/properties' },
  { label: 'Buy', to: '/properties?sort=newest' },
  { label: 'Rent', to: '/properties?type=APARTMENT' },
  { label: 'About Us', to: '/about' },
  { label: 'List Property', to: '/register?role=SELLER' }
];

export function PublicLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-ink">
      <header className="sticky top-0 z-30 border-b border-stone-border/80 bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />

          <nav className="hidden items-center gap-6 lg:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium transition hover:text-gold',
                    isActive && !link.to.includes('?') ? 'text-gold' : 'text-ink-muted'
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <ThemeToggle />
            {isAuthenticated && user ? (
              <>
                <Link to={getDashboardPathForRole(user.role)}>
                  <Button variant="secondary" size="sm">
                    <UserIcon className="h-4 w-4 text-gold" />
                    Dashboard
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">Login</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Sign Up</Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-border bg-sand text-ink"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-stone-border bg-sand lg:hidden"
            >
              <div className="space-y-1 px-4 py-4">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.label}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-xl px-4 py-2.5 text-sm font-medium text-ink hover:bg-cream hover:text-gold"
                  >
                    {link.label}
                  </Link>
                ))}
                <div className="mt-3 flex flex-col gap-2 border-t border-stone-border pt-3">
                  {isAuthenticated && user ? (
                    <>
                      <Link to={getDashboardPathForRole(user.role)} onClick={() => setMobileOpen(false)}>
                        <Button className="w-full" variant="secondary">Dashboard</Button>
                      </Link>
                      <Button className="w-full" variant="outline" onClick={handleLogout}>
                        Logout
                      </Button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setMobileOpen(false)}>
                        <Button className="w-full" variant="outline">Login</Button>
                      </Link>
                      <Link to="/register" onClick={() => setMobileOpen(false)}>
                        <Button className="w-full">Sign Up</Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-stone-border bg-cream/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="space-y-4">
            <BrandLogo />
            <p className="text-sm leading-relaxed text-ink-muted">
              A refined, AI-assisted Indian real estate marketplace connecting verified buyers and sellers across Hyderabad, Bengaluru, Mumbai, Delhi, and Pune.
            </p>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink">
              Discover
            </h4>
            <ul className="space-y-2.5 text-sm text-ink-muted">
              <li><Link to="/properties" className="hover:text-gold">Explore Properties</Link></li>
              <li><Link to="/properties?city=Hyderabad" className="hover:text-gold">Homes in Hyderabad</Link></li>
              <li><Link to="/properties?city=Bengaluru" className="hover:text-gold">Homes in Bengaluru</Link></li>
              <li><Link to="/properties?city=Mumbai" className="hover:text-gold">Homes in Mumbai</Link></li>
              <li><Link to="/properties?city=Pune" className="hover:text-gold">Homes in Pune</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink">
              Company
            </h4>
            <ul className="space-y-2.5 text-sm text-ink-muted">
              <li><Link to="/about" className="hover:text-gold">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-gold">Contact Us</Link></li>
              <li><Link to="/register?role=SELLER" className="hover:text-gold">List Your Property</Link></li>
              <li><Link to="/dashboard/buyer" className="hover:text-gold">Buyer Dashboard</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink">
              Legal
            </h4>
            <ul className="space-y-2.5 text-sm text-ink-muted">
              <li><Link to="/privacy" className="hover:text-gold">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-gold">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-stone-border/70 py-5 text-center text-xs text-ink-muted">
          © {new Date().getFullYear()} Haven Real Estate Marketplace. All rights reserved.
        </div>
      </footer>

      <FloatingAssistant />
    </div>
  );
}
