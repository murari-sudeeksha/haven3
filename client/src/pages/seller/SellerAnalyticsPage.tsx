import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Building2, CheckCircle2, Heart, Info, Send } from 'lucide-react';
import { sellerApi } from '@/api/seller.api';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: '#4F6356',
  DRAFT: '#B08D57',
  UNPUBLISHED: '#8C8275',
  FLAGGED: '#B4443A'
};

export function SellerAnalyticsPage() {
  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller', 'analytics'],
    queryFn: sellerApi.getDashboard
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !stats) return <ErrorState onRetry={() => refetch()} />;

  const statusCounts = stats.propertyPerformance.reduce<Record<string, number>>((acc, item) => {
    acc[item.listing_status] = (acc[item.listing_status] ?? 0) + 1;
    return acc;
  }, {});
  const statusPieData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

  const perfBarData = stats.propertyPerformance.slice(0, 10).map((p) => ({
    name: p.title.length > 18 ? `${p.title.slice(0, 18)}…` : p.title,
    Favorites: p.favorite_count,
    Inquiries: p.inquiry_count
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Performance</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Seller Analytics</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Properties', value: stats.totalProperties, icon: Building2 },
          { label: 'Published Listings', value: stats.publishedListings, icon: CheckCircle2 },
          { label: 'Total Favorites', value: stats.totalFavorites, icon: Heart },
          { label: 'Total Inquiries', value: stats.totalInquiries, icon: Send }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft text-gold">
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-4 font-display text-4xl font-bold text-ink">{card.value}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">{card.label}</p>
            </div>
          );
        })}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Per-property view totals and time-series view charts are not exposed by <code>GET /api/seller/analytics</code> because the existing Supabase schema has no property-view log table. All metrics shown below come directly from PostgreSQL aggregates.
        </p>
      </div>

      {stats.propertyPerformance.length === 0 ? (
        <EmptyState
          title="No listing analytics yet"
          description="Create and publish listings to see favorites and inquiry performance charts here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft lg:col-span-7">
            <h2 className="mb-4 font-display text-2xl font-semibold text-ink">
              Favorites & Inquiries per Property
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perfBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-color)',
                      borderRadius: '12px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Favorites" fill="#B08D57" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Inquiries" fill="#4F6356" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft lg:col-span-5">
            <h2 className="mb-4 font-display text-2xl font-semibold text-ink">
              Listings by Status
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {statusPieData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? '#B08D57'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
