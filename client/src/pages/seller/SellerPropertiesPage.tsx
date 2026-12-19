import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Edit3,
  Globe,
  Image as ImageIcon,
  PlusCircle,
  Search,
  Sparkles,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { sellerApi } from '@/api/seller.api';
import { Modal } from '@/components/Modal';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { formatINR, getPropertyImage } from '@/lib/utils';
import type { ListingStatus } from '@/types';

const STATUS_TABS: Array<'ALL' | ListingStatus> = ['ALL', 'DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'FLAGGED'];

export function SellerPropertiesPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | ListingStatus>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [promotePropertyId, setPromotePropertyId] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<'STANDARD_7D' | 'PREMIUM_30D' | 'SPOTLIGHT_90D'>('PREMIUM_30D');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller', 'properties', statusFilter],
    queryFn: () =>
      sellerApi.listProperties({
        listingStatus: statusFilter === 'ALL' ? undefined : statusFilter,
        page: 1,
        limit: 50
      })
  });

  const filteredItems = (data?.items ?? []).filter((prop) => {
    const needle = searchTerm.trim().toLowerCase();
    if (!needle) return true;
    return (
      prop.title.toLowerCase().includes(needle) ||
      (prop.city ?? '').toLowerCase().includes(needle) ||
      prop.type.toLowerCase().includes(needle)
    );
  });

  const publishMutation = useMutation({
    mutationFn: (listingId: string) => sellerApi.publishListing(listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller'] });
      toast.success('Listing published! Now visible to buyers.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const unpublishMutation = useMutation({
    mutationFn: (listingId: string) => sellerApi.unpublishListing(listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller'] });
      toast.success('Listing unpublished');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (propertyId: string) => sellerApi.deleteProperty(propertyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller'] });
      toast.success('Property deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const checkoutMutation = useMutation({
    mutationFn: () => sellerApi.checkoutFeaturedListing(promotePropertyId!, selectedPlan),
    onSuccess: (res) => {
      toast.success(`Mock payment ${res.status} (${res.currency} ${res.amount})`);
      setPromotePropertyId(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Inventory</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">My Properties</h1>
        </div>
        <Link to="/dashboard/seller/properties/new">
          <Button variant="gold">
            <PlusCircle className="h-4 w-4" /> Add Property
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === s
                  ? 'border-gold bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                  : 'border-stone-border bg-sand text-ink-muted hover:border-gold'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="relative min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search properties..."
            className="h-9 w-full rounded-full border border-stone-border bg-sand pl-9 pr-3 text-xs text-ink focus:border-gold focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No properties in this view"
          description="Create a new property listing to start showcasing residences to buyers."
          action={<Link to="/dashboard/seller/properties/new"><Button variant="gold">Create Property</Button></Link>}
        />
      ) : (
        <div className="space-y-4">
          {filteredItems.map((prop) => (
            <div
              key={prop.id}
              className="flex flex-col gap-4 rounded-2xl border border-stone-border bg-sand p-4 shadow-soft sm:flex-row sm:items-center"
            >
              <img
                src={getPropertyImage(prop.primary_image_url)}
                alt={prop.title}
                className="h-28 w-full shrink-0 rounded-xl object-cover sm:w-40"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-display text-2xl font-semibold text-ink">{prop.title}</h3>
                  <Badge
                    variant={
                      prop.listing_status === 'PUBLISHED'
                        ? 'success'
                        : prop.listing_status === 'FLAGGED'
                          ? 'danger'
                          : prop.listing_status === 'DRAFT'
                            ? 'warning'
                            : 'neutral'
                    }
                  >
                    {prop.listing_status}
                  </Badge>
                </div>
                <p className="text-xs text-ink-muted">
                  {prop.type} · {prop.city ?? 'India'} · {prop.media_count} media files
                </p>
                <p className="font-display text-xl font-bold text-ink">{formatINR(prop.price)}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/dashboard/seller/properties/${prop.id}/edit`}>
                  <Button variant="outline" size="sm">
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </Button>
                </Link>
                <Link to={`/dashboard/seller/properties/${prop.id}/media`}>
                  <Button variant="secondary" size="sm">
                    <ImageIcon className="h-3.5 w-3.5" /> Media
                  </Button>
                </Link>
                {prop.listing_status === 'PUBLISHED' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => unpublishMutation.mutate(prop.listing_id)}
                  >
                    Unpublish
                  </Button>
                ) : (
                  <Button
                    variant="gold"
                    size="sm"
                    disabled={prop.listing_status === 'FLAGGED'}
                    onClick={() => publishMutation.mutate(prop.listing_id)}
                  >
                    <Globe className="h-3.5 w-3.5" /> Publish
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPromotePropertyId(prop.id)}
                  title="Mock featured checkout"
                >
                  <Sparkles className="h-3.5 w-3.5 text-gold" />
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete "${prop.title}"? This removes its listing and media.`)) {
                      deleteMutation.mutate(prop.id);
                    }
                  }}
                  className="rounded-full p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  aria-label="Delete property"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(promotePropertyId)}
        onClose={() => setPromotePropertyId(null)}
        title="Promote Listing (Mock Checkout)"
      >
        <div className="space-y-4">
          <p className="text-xs text-ink-muted">
            Uses Haven's mock payment gateway adapter (no real charges; no <code>featured_payments</code> table exists in Supabase).
          </p>
          <div className="space-y-2">
            {[
              { id: 'STANDARD_7D' as const, label: 'Standard — 7 Days', price: '₹499' },
              { id: 'PREMIUM_30D' as const, label: 'Premium — 30 Days', price: '₹1,499' },
              { id: 'SPOTLIGHT_90D' as const, label: 'Spotlight — 90 Days', price: '₹3,499' }
            ].map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlan(plan.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm transition ${
                  selectedPlan === plan.id
                    ? 'border-gold bg-gold-soft/50 dark:bg-gold/15'
                    : 'border-stone-border bg-ivory'
                }`}
              >
                <span className="font-medium text-ink">{plan.label}</span>
                <span className="font-bold text-ink">{plan.price}</span>
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setPromotePropertyId(null)}>Cancel</Button>
            <Button variant="gold" isLoading={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate()}>
              Complete Mock Payment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
