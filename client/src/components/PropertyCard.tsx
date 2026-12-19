import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bath, BedDouble, Heart, MapPin, Maximize2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { favoritesApi } from '@/api/services';
import { useAuth } from '@/context/AuthContext';
import { cn, formatINR, getPropertyImage } from '@/lib/utils';
import type { PublicPropertySummary } from '@/types';
import { Badge } from './ui';

interface PropertyCardProps {
  property: PublicPropertySummary;
  layout?: 'grid' | 'list';
  isFavorited?: boolean;
  onFavoriteChange?: (propertyId: string, nextState: boolean) => void;
}

export function PropertyCard({
  property,
  layout = 'grid',
  isFavorited = false,
  onFavoriteChange
}: PropertyCardProps) {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      toast.info('Sign in as a buyer to save favorites');
      navigate('/login');
      return;
    }
    if (user?.role !== 'BUYER') {
      toast.info('Only buyer accounts can save favorites');
      return;
    }

    setBusy(true);
    try {
      if (isFavorited) {
        await favoritesApi.remove(property.id);
        onFavoriteChange?.(property.id, false);
        toast.success('Removed from favorites');
      } else {
        await favoritesApi.add(property.id);
        onFavoriteChange?.(property.id, true);
        toast.success('Saved to favorites');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update favorites'));
    } finally {
      setBusy(false);
    }
  };

  const imageUrl = getPropertyImage(property.primary_image_url);
  const locationText = [property.address, property.city].filter(Boolean).join(', ') || property.state || 'India';

  if (layout === 'list') {
    return (
      <Link
        to={`/properties/${property.id}`}
        className="group flex flex-col overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft transition-all duration-300 hover:border-gold/50 hover:shadow-card sm:flex-row"
      >
        <div className="relative h-56 w-full shrink-0 overflow-hidden sm:h-auto sm:w-72">
          <img
            src={imageUrl}
            alt={property.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleFavoriteClick}
            aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
            className={cn(
              'absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-earth-deep shadow backdrop-blur transition hover:scale-105',
              isFavorited && 'text-red-600'
            )}
          >
            <Heart className={cn('h-4 w-4', isFavorited && 'fill-current')} />
          </button>
          <Badge variant="gold" className="absolute left-3 top-3 bg-white/90 backdrop-blur">
            {property.type}
          </Badge>
        </div>

        <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-semibold text-ink transition group-hover:text-gold">
                  {property.title}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" />
                  <span className="line-clamp-1">{locationText}</span>
                </p>
              </div>
              <p className="shrink-0 font-display text-2xl font-bold text-ink">
                {formatINR(property.price, true)}
              </p>
            </div>
            {property.description && (
              <p className="mt-3 line-clamp-2 text-sm text-ink-muted">{property.description}</p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-border pt-4 text-xs font-medium text-ink-muted">
            <div className="flex flex-wrap items-center gap-4">
              {property.bedrooms !== null && (
                <span className="inline-flex items-center gap-1.5">
                  <BedDouble className="h-4 w-4 text-gold" /> {property.bedrooms} BHK
                </span>
              )}
              {property.bathrooms !== null && (
                <span className="inline-flex items-center gap-1.5">
                  <Bath className="h-4 w-4 text-gold" /> {property.bathrooms} Bath
                </span>
              )}
              {property.area_sqft !== null && (
                <span className="inline-flex items-center gap-1.5">
                  <Maximize2 className="h-4 w-4 text-gold" /> {property.area_sqft.toLocaleString('en-IN')} sq.ft
                </span>
              )}
            </div>

            {property.review_count > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                {property.average_rating.toFixed(1)}
                <span className="font-normal text-ink-muted">({property.review_count})</span>
              </span>
            )}
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/properties/${property.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/50 hover:shadow-card"
    >
      <div className="relative h-56 overflow-hidden">
        <img
          src={imageUrl}
          alt={property.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent" />
        <Badge
          variant="gold"
          className="absolute left-3.5 top-3.5 border-0 bg-earth-deep/85 text-ivory backdrop-blur"
        >
          {property.type}
        </Badge>
        <button
          type="button"
          disabled={busy}
          onClick={handleFavoriteClick}
          aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
          className={cn(
            'absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-earth-deep shadow backdrop-blur transition hover:scale-105',
            isFavorited && 'text-red-600'
          )}
        >
          <Heart className={cn('h-4 w-4', isFavorited && 'fill-current')} />
        </button>
        <p className="absolute bottom-3 left-3.5 font-display text-2xl font-bold text-white drop-shadow">
          {formatINR(property.price, true)}
        </p>
        {property.review_count > 0 && (
          <span className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-earth-deep shadow">
            <Star className="h-3 w-3 fill-gold text-gold" />
            {property.average_rating.toFixed(1)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-1 font-display text-xl font-semibold text-ink transition group-hover:text-gold">
          {property.title}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" />
          <span className="line-clamp-1">{locationText}</span>
        </p>

        <div className="mt-auto flex items-center gap-4 border-t border-stone-border pt-4 text-xs font-medium text-ink-muted">
          {property.bedrooms !== null && (
            <span className="inline-flex items-center gap-1">
              <BedDouble className="h-3.5 w-3.5 text-gold" /> {property.bedrooms} BHK
            </span>
          )}
          {property.bathrooms !== null && (
            <span className="inline-flex items-center gap-1">
              <Bath className="h-3.5 w-3.5 text-gold" /> {property.bathrooms}
            </span>
          )}
          {property.area_sqft !== null && (
            <span className="inline-flex items-center gap-1">
              <Maximize2 className="h-3.5 w-3.5 text-gold" /> {property.area_sqft.toLocaleString('en-IN')} sf
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
