import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, MapPin, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { favoritesApi } from '@/api/services';
import { Badge, Button, EmptyState, ErrorState, PropertyCardSkeleton } from '@/components/ui';
import { formatINR, getPropertyImage } from '@/lib/utils';

export function BuyerFavoritesPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['favorites', 'list'],
    queryFn: () => favoritesApi.list(1, 50)
  });

  const removeMutation = useMutation({
    mutationFn: (propertyId: string) => favoritesApi.remove(propertyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      queryClient.invalidateQueries({ queryKey: ['buyer', 'dashboard'] });
      toast.success('Removed from favorites');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Saved Collection</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">My Favorites</h1>
      </div>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => <PropertyCardSkeleton key={idx} />)}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="No favorite properties yet"
          description="Tap the heart icon on any residence to save it here for quick comparison."
          action={<Link to="/properties"><Button variant="gold">Explore Properties</Button></Link>}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data!.items.map((fav) => (
            <div
              key={fav.favorite_id}
              className="overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft"
            >
              <Link to={`/properties/${fav.property_id}`} className="relative block h-48 overflow-hidden">
                <img
                  src={getPropertyImage(fav.primary_image_url)}
                  alt={fav.property.title}
                  className="h-full w-full object-cover transition hover:scale-105"
                />
                <Badge
                  variant={fav.listing_status === 'PUBLISHED' ? 'success' : 'warning'}
                  className="absolute left-3 top-3"
                >
                  {fav.listing_status}
                </Badge>
              </Link>
              <div className="space-y-3 p-5">
                <Link to={`/properties/${fav.property_id}`} className="block">
                  <h3 className="line-clamp-1 font-display text-xl font-semibold text-ink hover:text-gold">
                    {fav.property.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                    <MapPin className="h-3.5 w-3.5 text-gold" />
                    {fav.property.city ?? 'India'}
                  </p>
                </Link>
                <div className="flex items-center justify-between border-t border-stone-border pt-3">
                  <p className="font-display text-2xl font-bold text-ink">
                    {formatINR(fav.property.price, true)}
                  </p>
                  <button
                    type="button"
                    disabled={removeMutation.isPending}
                    onClick={() => removeMutation.mutate(fav.property_id)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
