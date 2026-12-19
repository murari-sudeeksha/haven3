import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, CheckCircle2, Heart, PlusCircle, Send } from 'lucide-react';
import { sellerApi } from '@/api/seller.api';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { formatINR, formatRelativeTime } from '@/lib/utils';

export function SellerOverviewPage() {
  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller', 'dashboard'],
    queryFn: sellerApi.getDashboard
  });

  if (isError) {
    return <ErrorState description="Unable to load seller analytics." onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Analytics & Overview</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Seller Dashboard</h1>
        </div>
        <Link to="/dashboard/seller/properties/new">
          <Button variant="gold">
            <PlusCircle className="h-4 w-4" /> Add Property
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Properties', value: stats?.totalProperties ?? 0, icon: Building2 },
          { label: 'Published Listings', value: stats?.publishedListings ?? 0, icon: CheckCircle2 },
          { label: 'Total Inquiries', value: stats?.totalInquiries ?? 0, icon: Send },
          { label: 'Total Favorites', value: stats?.totalFavorites ?? 0, icon: Heart }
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
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {card.label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Performance Table */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-2xl font-semibold text-ink">Property Performance</h2>
          {(stats?.propertyPerformance.length ?? 0) === 0 ? (
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="No properties created yet"
              description="Create your first property draft, upload photos, and publish it to reach buyers."
              action={<Link to="/dashboard/seller/properties/new"><Button variant="gold">Create Property</Button></Link>}
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-stone-border bg-sand shadow-soft">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-border bg-cream/60 text-[11px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Property</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Media</th>
                    <th className="px-4 py-3">Favs</th>
                    <th className="px-4 py-3">Inq</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-border">
                  {stats!.propertyPerformance.map((p) => (
                    <tr key={p.id} className="hover:bg-cream/40">
                      <td className="px-4 py-3">
                        <Link
                          to={`/dashboard/seller/properties/${p.id}/media`}
                          className="font-semibold text-ink hover:text-gold"
                        >
                          {p.title}
                        </Link>
                        <p className="text-[11px] text-ink-muted">
                          {p.city ?? 'India'} · {formatINR(p.price, true)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            p.listing_status === 'PUBLISHED'
                              ? 'success'
                              : p.listing_status === 'FLAGGED'
                                ? 'danger'
                                : p.listing_status === 'DRAFT'
                                  ? 'warning'
                                  : 'neutral'
                          }
                        >
                          {p.listing_status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{p.image_count} img / {p.video_count} vid</td>
                      <td className="px-4 py-3 font-semibold text-ink">{p.favorite_count}</td>
                      <td className="px-4 py-3 font-semibold text-ink">{p.inquiry_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Inquiries */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">Recent Inquiries</h2>
            <Link to="/dashboard/seller/inquiries" className="text-xs font-semibold text-gold hover:underline">
              View all →
            </Link>
          </div>
          <div className="rounded-2xl border border-stone-border bg-sand p-4 shadow-soft">
            {(stats?.recentInquiries.length ?? 0) === 0 ? (
              <p className="py-8 text-center text-sm text-ink-muted">No inquiries received yet.</p>
            ) : (
              <ul className="divide-y divide-stone-border">
                {stats!.recentInquiries.slice(0, 6).map((inq) => (
                  <li key={inq.id} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">{inq.buyer_name}</p>
                      <Badge variant={inq.status === 'OPEN' ? 'success' : 'neutral'}>{inq.status}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-gold">{inq.property_title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{inq.message}</p>
                    <p className="mt-1 text-[10px] text-ink-muted">{formatRelativeTime(inq.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
