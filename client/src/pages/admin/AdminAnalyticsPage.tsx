import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Info } from 'lucide-react';
import { adminApi } from '@/api/admin.api';
import { Badge, ErrorState, Skeleton } from '@/components/ui';
import { formatINR } from '@/lib/utils';

const PIE_COLORS = ['#B08D57', '#4F6356', '#8C8275', '#B4443A'];

export function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'reports', days],
    queryFn: () => adminApi.getReports(days)
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const rolePieData = [
    { name: 'Buyers', value: data.buyersVsSellers.buyers },
    { name: 'Sellers', value: data.buyersVsSellers.sellers }
  ].filter((d) => d.value > 0);

  const statusPieData = [
    { name: 'Published', value: data.publishedVsUnpublished.published },
    { name: 'Unpublished', value: data.publishedVsUnpublished.unpublished },
    { name: 'Draft', value: data.publishedVsUnpublished.draft },
    { name: 'Flagged', value: data.publishedVsUnpublished.flagged }
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Intelligence</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Reports & Analytics</h1>
        </div>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-10 rounded-full border border-stone-border bg-sand px-4 text-xs font-semibold text-ink"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last 365 days</option>
        </select>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Users', value: data.userStatistics.total },
          { label: 'Active Users', value: data.userStatistics.active },
          { label: 'Searches (Session)', value: data.platformActivity.totalSearches },
          { label: 'Property Views (Session)', value: data.platformActivity.totalPropertyViews }
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{kpi.label}</p>
            <p className="mt-2 font-display text-4xl font-bold text-ink">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{data.analyticsNotice}</p>
      </div>

      {/* Charts Row 1: Pie charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
          <h2 className="mb-4 font-display text-2xl font-semibold text-ink">Buyers vs Sellers</h2>
          {rolePieData.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-muted">No users registered yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={rolePieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={86} paddingAngle={3}>
                    {rolePieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
          <h2 className="mb-4 font-display text-2xl font-semibold text-ink">Listing Status Breakdown</h2>
          {statusPieData.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-muted">No listings created yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={86} paddingAngle={3}>
                    {statusPieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: City BarChart & Inquiries LineChart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
          <h2 className="mb-4 font-display text-2xl font-semibold text-ink">Listings by City</h2>
          {data.listingsByCity.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-muted">No city distribution data yet.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.listingsByCity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="city" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Listings" fill="#B08D57" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
          <h2 className="mb-4 font-display text-2xl font-semibold text-ink">
            Inquiries Over Time ({days}d)
          </h2>
          {data.inquiriesOverTime.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-muted">No inquiries in this time window.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.inquiriesOverTime}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" name="Inquiries" stroke="#4F6356" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Popular Search Terms */}
      <div className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
        <h2 className="mb-3 font-display text-2xl font-semibold text-ink">
          Popular Search Terms (In-Memory)
        </h2>
        {data.popularSearchTerms.length === 0 ? (
          <p className="text-sm text-ink-muted">No search terms recorded since last server start.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data.popularSearchTerms.map((term) => (
              <Badge key={term.term} variant="gold" className="px-3 py-1.5 text-xs">
                {term.term} · {term.count}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Top Performing Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
          <h2 className="font-display text-2xl font-semibold text-ink">Top Properties by Favorites</h2>
          {data.topPropertiesByFavorites.length === 0 ? (
            <p className="text-sm text-ink-muted">No favorites recorded yet.</p>
          ) : (
            <ul className="divide-y divide-stone-border text-sm">
              {data.topPropertiesByFavorites.map((p) => (
                <li key={p.property_id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-ink">{p.title}</p>
                    <p className="text-xs text-ink-muted">{p.city ?? 'India'} · {formatINR(p.price, true)}</p>
                  </div>
                  <Badge variant="gold">{p.favorite_count} favs</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
          <h2 className="font-display text-2xl font-semibold text-ink">Top Properties by Inquiries</h2>
          {data.topPropertiesByInquiries.length === 0 ? (
            <p className="text-sm text-ink-muted">No inquiries recorded yet.</p>
          ) : (
            <ul className="divide-y divide-stone-border text-sm">
              {data.topPropertiesByInquiries.map((p) => (
                <li key={p.property_id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-ink">{p.title}</p>
                    <p className="text-xs text-ink-muted">{p.city ?? 'India'} · {formatINR(p.price, true)}</p>
                  </div>
                  <Badge variant="success">{p.inquiry_count} inq</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
