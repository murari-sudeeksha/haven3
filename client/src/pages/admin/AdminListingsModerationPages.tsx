import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, EyeOff, Search, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/api/admin.api';
import { getApiErrorMessage } from '@/api/client';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { formatINR } from '@/lib/utils';
import type { ListingStatus, ReviewStatus } from '@/types';

export function AdminListingsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | ListingStatus>('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'listings', search, status],
    queryFn: () =>
      adminApi.listListings({
        search: search.trim() || undefined,
        status: status || undefined,
        page: 1,
        limit: 50
      })
  });

  const unpubMutation = useMutation({
    mutationFn: (id: string) => adminApi.forceUnpublishListing(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Listing force-unpublished');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminApi.approveFlaggedListing(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Listing published');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deletePropMutation = useMutation({
    mutationFn: (propertyId: string) => adminApi.deleteProperty(propertyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Property deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Oversight</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Listings & Properties</h1>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-border bg-sand p-4 shadow-soft">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, city, or seller..."
            className="h-10 w-full rounded-xl border border-stone-border bg-ivory pl-9 pr-3 text-sm text-ink"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | ListingStatus)}
          className="h-10 rounded-xl border border-stone-border bg-ivory px-3 text-sm text-ink"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">DRAFT</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="UNPUBLISHED">UNPUBLISHED</option>
          <option value="FLAGGED">FLAGGED</option>
        </select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-border bg-sand shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-border bg-cream/60 text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Property</th>
                <th className="px-4 py-3">Seller</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border">
              {(data?.items ?? []).map((item) => (
                <tr key={item.id} className="hover:bg-cream/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{item.property_title}</p>
                    <p className="text-[11px] text-ink-muted">
                      {item.property_city ?? 'India'} · {formatINR(item.property_price, true)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-ink">{item.seller_name}</p>
                    <p className="text-[11px] text-ink-muted">{item.seller_email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        item.status === 'PUBLISHED'
                          ? 'success'
                          : item.status === 'FLAGGED'
                            ? 'danger'
                            : item.status === 'DRAFT'
                              ? 'warning'
                              : 'neutral'
                      }
                    >
                      {item.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {item.status === 'FLAGGED' && (
                        <Button size="sm" variant="gold" onClick={() => approveMutation.mutate(item.id)}>
                          Approve
                        </Button>
                      )}
                      {item.status === 'PUBLISHED' && (
                        <Button size="sm" variant="outline" onClick={() => unpubMutation.mutate(item.id)}>
                          Force Unpublish
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${item.property_title}"?`)) {
                            deletePropMutation.mutate(item.property_id);
                          }
                        }}
                        className="rounded-full p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        aria-label="Delete property"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminModerationPage() {
  const queryClient = useQueryClient();

  const flaggedListings = useQuery({
    queryKey: ['admin', 'moderation', 'listings'],
    queryFn: () => adminApi.listFlaggedListings()
  });

  const flaggedReviews = useQuery({
    queryKey: ['admin', 'moderation', 'reviews'],
    queryFn: () => adminApi.listFlaggedReviews()
  });

  const approveListing = useMutation({
    mutationFn: (id: string) => adminApi.approveFlaggedListing(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Flagged listing approved & published');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const setReviewStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReviewStatus }) =>
      adminApi.setReviewStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Review moderation status updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const delReview = useMutation({
    mutationFn: (id: string) => adminApi.deleteReview(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Review removed');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Trust & Safety</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Moderation Queue</h1>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Flagged Listings ({flaggedListings.data?.items.length ?? 0})
        </h2>
        {(flaggedListings.data?.items.length ?? 0) === 0 ? (
          <EmptyState title="No flagged listings" description="All listings are currently clear." />
        ) : (
          <div className="space-y-3">
            {flaggedListings.data!.items.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-border bg-sand p-5">
                <div>
                  <p className="font-semibold text-ink">{l.property_title}</p>
                  <p className="text-xs text-ink-muted">Seller: {l.seller_name} · {l.property_city ?? 'India'}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="gold" onClick={() => approveListing.mutate(l.id)}>
                    <Check className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => adminApi.forceUnpublishListing(l.id).then(() => queryClient.invalidateQueries({ queryKey: ['admin'] }))}>
                    Unpublish
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Flagged Reviews ({flaggedReviews.data?.items.length ?? 0})
        </h2>
        {(flaggedReviews.data?.items.length ?? 0) === 0 ? (
          <EmptyState title="No flagged reviews" description="All reviews are currently moderated." />
        ) : (
          <div className="space-y-3">
            {flaggedReviews.data!.items.map((r) => (
              <div key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-stone-border bg-sand p-5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">{r.reviewer_name} on <span className="text-gold">{r.property_title}</span></p>
                  <p className="text-xs text-ink-muted">{r.comment ?? '(No comment text)'}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setReviewStatus.mutate({ id: r.id, status: 'VISIBLE' })}>
                    <Check className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setReviewStatus.mutate({ id: r.id, status: 'HIDDEN' })}>
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => delReview.mutate(r.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminReviewsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | ReviewStatus>('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'reviews', search, status],
    queryFn: () =>
      adminApi.listReviews({
        search: search.trim() || undefined,
        status: status || undefined,
        page: 1,
        limit: 50
      })
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status: next }: { id: string; status: ReviewStatus }) =>
      adminApi.setReviewStatus(id, next),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Review status updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteReview(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Review deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Feedback Control</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Review Management</h1>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-border bg-sand p-4 shadow-soft">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search review comment, property, or reviewer..."
            className="h-10 w-full rounded-xl border border-stone-border bg-ivory pl-9 pr-3 text-sm text-ink"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | ReviewStatus)}
          className="h-10 rounded-xl border border-stone-border bg-ivory px-3 text-sm text-ink"
        >
          <option value="">All Statuses</option>
          <option value="VISIBLE">VISIBLE</option>
          <option value="HIDDEN">HIDDEN</option>
          <option value="FLAGGED">FLAGGED</option>
        </select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-3">
          {(data?.items ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink">{r.reviewer_name}</p>
                  <Badge variant={r.status === 'VISIBLE' ? 'success' : r.status === 'FLAGGED' ? 'danger' : 'neutral'}>
                    {r.status}
                  </Badge>
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-gold">
                    <Star className="h-3.5 w-3.5 fill-current" /> {r.rating}
                  </span>
                </div>
                <p className="text-xs text-gold">{r.property_title}</p>
                <p className="text-sm text-ink-muted">{r.comment ?? '(No comment text)'}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={r.status}
                  onChange={(e) =>
                    statusMutation.mutate({ id: r.id, status: e.target.value as ReviewStatus })
                  }
                  className="rounded-lg border border-stone-border bg-ivory px-2.5 py-1.5 text-xs font-medium text-ink"
                >
                  <option value="VISIBLE">VISIBLE</option>
                  <option value="HIDDEN">HIDDEN</option>
                  <option value="FLAGGED">FLAGGED</option>
                </select>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(r.id)}
                  className="rounded-full p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  aria-label="Delete review"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
