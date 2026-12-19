import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bell, Compass, Heart, MessageSquare, Send, Sparkles } from 'lucide-react';
import { favoritesApi, propertiesApi } from '@/api/services';
import { usersApi } from '@/api/users.api';
import { PropertyCard } from '@/components/PropertyCard';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { formatINR, formatRelativeTime, getPropertyImage, getRecentlyViewed } from '@/lib/utils';

export function BuyerOverviewPage() {
  const navigate = useNavigate();
  const [aiQuery, setAiQuery] = useState('');

  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ['buyer', 'dashboard'],
    queryFn: usersApi.getBuyerDashboard
  });

  const { data: recentFavorites } = useQuery({
    queryKey: ['favorites', 'recent'],
    queryFn: () => favoritesApi.list(1, 3)
  });

  const { data: recommended } = useQuery({
    queryKey: ['properties', 'featured', 'buyer'],
    queryFn: () => propertiesApi.getFeatured(3)
  });

  const recentlyViewed = getRecentlyViewed().slice(0, 4);

  if (isError) {
    return <ErrorState description="Unable to load buyer dashboard." onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Overview</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Buyer Dashboard</h1>
      </div>

      {/* Buyer AI Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = aiQuery.trim();
          if (trimmed) {
            navigate(`/properties?ai=${encodeURIComponent(trimmed)}`);
          } else {
            navigate('/properties');
          }
        }}
        className="flex flex-col gap-3 rounded-2xl border border-stone-border bg-sand p-3 shadow-soft sm:flex-row sm:items-center"
      >
        <div className="flex flex-1 items-center gap-2.5 px-2">
          <Sparkles className="h-4 w-4 shrink-0 text-gold" />
          <input
            type="text"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder='Ask AI: "3 BHK flat in Hyderabad under 80 lakhs with gym"'
            className="h-10 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted/65 focus:outline-none"
          />
        </div>
        <Button type="submit" variant="gold" size="md">
          <Sparkles className="h-4 w-4" /> AI Search
        </Button>
      </form>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Saved Properties',
            value: stats?.totalFavorites ?? 0,
            icon: Heart,
            to: '/dashboard/buyer/favorites'
          },
          {
            label: 'Active Inquiries',
            value: stats?.openInquiries ?? 0,
            icon: Send,
            to: '/dashboard/buyer/inquiries'
          },
          {
            label: 'Unread Notifications',
            value: stats?.unreadNotifications ?? 0,
            icon: Bell,
            to: '/dashboard/buyer/notifications'
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-2xl border border-stone-border bg-sand p-6 shadow-soft transition hover:border-gold"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft text-gold">
                  <Icon className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-gold" />
              </div>
              {isLoading ? (
                <Skeleton className="mt-4 h-9 w-16" />
              ) : (
                <p className="mt-4 font-display text-4xl font-bold text-ink">{card.value}</p>
              )}
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {card.label}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recently Saved */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">Recently Saved</h2>
            <Link to="/dashboard/buyer/favorites" className="text-xs font-semibold text-gold hover:underline">
              View all →
            </Link>
          </div>
          {(recentFavorites?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={<Heart className="h-5 w-5" />}
              title="No saved homes yet"
              description="Save listings you love while exploring to compare them here."
              action={<Link to="/properties"><Button size="sm" variant="gold">Explore Properties</Button></Link>}
            />
          ) : (
            <div className="space-y-3">
              {recentFavorites!.items.map((fav) => (
                <Link
                  key={fav.favorite_id}
                  to={`/properties/${fav.property_id}`}
                  className="flex items-center gap-4 rounded-2xl border border-stone-border bg-sand p-3 transition hover:border-gold"
                >
                  <img
                    src={getPropertyImage(fav.primary_image_url)}
                    alt={fav.property.title}
                    className="h-16 w-20 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{fav.property.title}</p>
                    <p className="text-xs text-ink-muted">{fav.property.city ?? 'India'}</p>
                  </div>
                  <p className="shrink-0 font-display text-lg font-bold text-ink">
                    {formatINR(fav.property.price, true)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">Recent Notifications</h2>
            <Link to="/dashboard/buyer/notifications" className="text-xs font-semibold text-gold hover:underline">
              See all →
            </Link>
          </div>
          <div className="rounded-2xl border border-stone-border bg-sand p-4 shadow-soft">
            {(stats?.recentNotifications.length ?? 0) === 0 ? (
              <div className="py-8 text-center text-sm text-ink-muted">
                <MessageSquare className="mx-auto mb-2 h-6 w-6 text-gold/70" />
                No notifications yet.
              </div>
            ) : (
              <ul className="divide-y divide-stone-border">
                {stats!.recentNotifications.slice(0, 5).map((n) => (
                  <li key={n.id} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs leading-relaxed text-ink">{n.message}</p>
                      {!n.is_read && <Badge variant="gold">New</Badge>}
                    </div>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      {formatRelativeTime(n.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Recently Viewed (local history) */}
      {recentlyViewed.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink">Recently Viewed</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyViewed.map((item) => (
              <Link
                key={item.id}
                to={`/properties/${item.id}`}
                className="overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft transition hover:border-gold"
              >
                <img
                  src={getPropertyImage(item.image)}
                  alt={item.title}
                  className="h-32 w-full object-cover"
                />
                <div className="p-3.5">
                  <p className="line-clamp-1 text-sm font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {item.city ?? 'India'} · {formatINR(item.price, true)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recommended */}
      {(recommended?.items.length ?? 0) > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">Recommended For You</h2>
            <Link to="/properties" className="inline-flex items-center gap-1 text-xs font-semibold text-gold hover:underline">
              <Compass className="h-3.5 w-3.5" /> Explore more
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recommended!.items.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
