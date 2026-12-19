import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, Flag, Info, Send, Users } from 'lucide-react';
import { adminApi } from '@/api/admin.api';
import { Badge, ErrorState, Skeleton } from '@/components/ui';

export function AdminOverviewPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: adminApi.getOverview
  });

  if (isError) return <ErrorState description="Unable to load admin dashboard." onRetry={() => refetch()} />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Platform Control</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Admin Overview</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Users', value: data?.users.total ?? 0, sub: `${data?.users.buyers ?? 0} buyers · ${data?.users.sellers ?? 0} sellers`, icon: Users },
          { label: 'Total Properties', value: data?.properties.total ?? 0, sub: `${data?.totalPublishedListings ?? 0} published`, icon: Building2 },
          { label: 'Total Inquiries', value: data?.totalInquiries ?? 0, sub: 'All conversations', icon: Send },
          {
            label: 'Moderation Queue',
            value: (data?.moderationQueue.flaggedListings ?? 0) + (data?.moderationQueue.flaggedReviews ?? 0),
            sub: `${data?.moderationQueue.flaggedListings ?? 0} listings · ${data?.moderationQueue.flaggedReviews ?? 0} reviews`,
            icon: Flag
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft text-gold">
                <Icon className="h-5 w-5" />
              </span>
              {isLoading ? (
                <Skeleton className="mt-4 h-9 w-16" />
              ) : (
                <p className="mt-4 font-display text-4xl font-bold text-ink">{card.value}</p>
              )}
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">{card.label}</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
            <h2 className="font-display text-2xl font-semibold text-ink">Listings by Status</h2>
            <div className="space-y-3">
              {Object.entries(data.listingsByStatus).map(([status, count]) => {
                const max = Math.max(1, data.properties.total);
                const pct = Math.round((count / max) * 100);
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-ink">{status}</span>
                      <span className="text-ink-muted">{count}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-cream">
                      <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-ink">Platform Activity</h2>
              <Link to="/dashboard/admin/analytics" className="text-xs font-semibold text-gold hover:underline">
                Full reports →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-cream/70 p-3.5">
                <p className="text-xs text-ink-muted">Searches</p>
                <p className="font-display text-3xl font-bold text-ink">{data.platformActivity.totalSearches}</p>
              </div>
              <div className="rounded-xl bg-cream/70 p-3.5">
                <p className="text-xs text-ink-muted">Property Views</p>
                <p className="font-display text-3xl font-bold text-ink">{data.platformActivity.totalPropertyViews}</p>
              </div>
              <div className="rounded-xl bg-cream/70 p-3.5">
                <p className="text-xs text-ink-muted">Favorites Added</p>
                <p className="font-display text-3xl font-bold text-ink">{data.platformActivity.totalFavoritesAdded}</p>
              </div>
              <div className="rounded-xl bg-cream/70 p-3.5">
                <p className="text-xs text-ink-muted">Inquiries Created</p>
                <p className="font-display text-3xl font-bold text-ink">{data.platformActivity.totalInquiriesCreated}</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 text-[11px] text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{data.analyticsNotice}</span>
            </div>
          </div>
        </div>
      )}

      {data && (data.moderationQueue.flaggedListings > 0 || data.moderationQueue.flaggedReviews > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50/60 p-5 dark:border-red-900/40 dark:bg-red-950/20">
          <div className="flex items-center gap-3">
            <Badge variant="danger">Action Needed</Badge>
            <p className="text-sm font-medium text-ink">
              {data.moderationQueue.flaggedListings} flagged listing(s) and {data.moderationQueue.flaggedReviews} flagged review(s) await review.
            </p>
          </div>
          <Link to="/dashboard/admin/moderation" className="text-sm font-semibold text-gold hover:underline">
            Open Moderation Queue →
          </Link>
        </div>
      )}
    </div>
  );
}
