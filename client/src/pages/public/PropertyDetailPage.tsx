import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  MapPin,
  Maximize2,
  MessageSquare,
  Phone,
  Star,
  Trash2,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { favoritesApi, inquiriesApi, propertiesApi, reviewsApi } from '@/api/services';
import { Modal } from '@/components/Modal';
import { PropertyCard } from '@/components/PropertyCard';
import { SinglePropertyMap } from '@/components/PropertyMap';
import { Badge, Button, ErrorState, PageLoader } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { cn, formatINR, getPropertyImage, recordRecentlyViewed, resolveAssetUrl } from '@/lib/utils';

export function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuth();

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState('');

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  const { data: detail, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['properties', 'detail', id],
    queryFn: () => propertiesApi.getDetail(id!),
    enabled: Boolean(id)
  });

  const { data: similarData } = useQuery({
    queryKey: ['properties', 'similar', detail?.property.city, detail?.property.type],
    queryFn: () =>
      propertiesApi.search({
        city: detail?.property.city ?? undefined,
        limit: 4,
        sort: 'newest'
      }),
    enabled: Boolean(detail?.property.city)
  });

  const { data: favoritesData } = useQuery({
    queryKey: ['favorites', 'ids'],
    queryFn: () => favoritesApi.list(1, 100),
    enabled: isAuthenticated && user?.role === 'BUYER'
  });

  useEffect(() => {
    if (detail) {
      recordRecentlyViewed({
        id: detail.property.id,
        title: detail.property.title,
        city: detail.property.city,
        price: Number(detail.property.price),
        type: detail.property.type,
        image: detail.images[0]?.url ?? null
      });
    }
  }, [detail]);

  const isFavorited = Boolean(
    favoritesData?.items.some((f) => f.property_id === detail?.property.id)
  );

  const toggleFavoriteMutation = useMutation({
    mutationFn: async () => {
      if (!detail) return;
      if (isFavorited) await favoritesApi.remove(detail.property.id);
      else await favoritesApi.add(detail.property.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      toast.success(isFavorited ? 'Removed from favorites' : 'Saved to favorites');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const createInquiryMutation = useMutation({
    mutationFn: async () => {
      if (!detail) return;
      return inquiriesApi.create(detail.property.id, inquiryMessage.trim());
    },
    onSuccess: () => {
      setInquiryModalOpen(false);
      setInquiryMessage('');
      queryClient.invalidateQueries({ queryKey: ['inquiries'] });
      toast.success('Inquiry sent to the seller!');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const submitReviewMutation = useMutation({
    mutationFn: async () => {
      if (!detail) return;
      if (editingReviewId) {
        return reviewsApi.update(editingReviewId, {
          rating: reviewRating,
          comment: reviewComment.trim() || null
        });
      }
      return reviewsApi.create(detail.property.id, {
        rating: reviewRating,
        comment: reviewComment.trim() || null
      });
    },
    onSuccess: () => {
      setReviewComment('');
      setReviewRating(5);
      setEditingReviewId(null);
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', id] });
      toast.success(editingReviewId ? 'Review updated' : 'Review submitted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteReviewMutation = useMutation({
    mutationFn: (reviewId: string) => reviewsApi.remove(reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties', 'detail', id] });
      toast.success('Review deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  if (isLoading) return <PageLoader />;
  if (isError || !detail) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <ErrorState
          title="Property not found"
          description={getApiErrorMessage(error, 'This listing may be unpublished or unavailable.')}
          onRetry={() => refetch()}
        />
        <div className="mt-6 text-center">
          <Link to="/properties"><Button variant="outline">← Back to Explore</Button></Link>
        </div>
      </div>
    );
  }

  const images =
    detail.images.length > 0
      ? detail.images.map((m) => getPropertyImage(m.url))
      : [getPropertyImage(null)];
  const currentImg = images[activeImageIdx] ?? images[0];
  const fullAddress =
    [detail.location.address, detail.location.city, detail.location.state].filter(Boolean).join(', ') ||
    'India';
  const similar = (similarData?.items ?? []).filter((p) => p.id !== detail.property.id).slice(0, 3);
  const myExistingReview = detail.reviews.find((r) => r.user_id === user?.id);

  const handleFavoriteAction = () => {
    if (!isAuthenticated) {
      toast.info('Please sign in as a buyer to save favorites');
      navigate('/login');
      return;
    }
    if (user?.role !== 'BUYER') {
      toast.info('Only buyer accounts can save favorites');
      return;
    }
    toggleFavoriteMutation.mutate();
  };

  const handleOpenInquiry = () => {
    if (!isAuthenticated) {
      toast.info('Sign in as a buyer to contact the seller');
      navigate('/login');
      return;
    }
    if (user?.role !== 'BUYER') {
      toast.info('Only buyers can send property inquiries');
      return;
    }
    setInquiryModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/properties"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-gold"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Explore Properties
      </Link>

      {/* Gallery */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div
          className="group relative h-[380px] cursor-pointer overflow-hidden rounded-3xl border border-stone-border bg-cream sm:h-[460px] lg:col-span-8"
          onClick={() => setLightboxOpen(true)}
        >
          <img
            src={currentImg}
            alt={detail.property.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <Badge variant="gold" className="absolute left-4 top-4 border-0 bg-earth-deep/85 text-ivory">
            {detail.property.type}
          </Badge>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxOpen(true);
            }}
            className="absolute bottom-4 right-4 rounded-full bg-earth-deep/75 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-gold"
          >
            View fullscreen ({activeImageIdx + 1}/{images.length})
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 lg:col-span-4 lg:grid-cols-2">
          {images.slice(0, 4).map((src, idx) => (
            <button
              key={src + idx}
              type="button"
              onClick={() => setActiveImageIdx(idx)}
              className={cn(
                'overflow-hidden rounded-2xl border-2 transition',
                idx === activeImageIdx
                  ? 'border-gold'
                  : 'border-transparent opacity-80 hover:opacity-100'
              )}
            >
              <img src={src} alt={`Gallery ${idx + 1}`} className="h-28 w-full object-cover lg:h-[222px]" />
            </button>
          ))}
        </div>
      </div>

      {/* Main Content + Sidebar */}
      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-8">
          <div className="border-b border-stone-border pb-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="font-display text-4xl font-semibold text-ink sm:text-5xl">
                  {detail.property.title}
                </h1>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
                  <MapPin className="h-4 w-4 text-gold" /> {fullAddress}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-display text-4xl font-bold text-ink">
                  {formatINR(detail.property.price)}
                </p>
                {detail.ratingSummary.totalReviews > 0 && (
                  <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-ink">
                    <Star className="h-4 w-4 fill-gold text-gold" />
                    {detail.ratingSummary.averageRating.toFixed(1)}
                    <span className="font-normal text-ink-muted">
                      ({detail.ratingSummary.totalReviews} reviews)
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-6 rounded-2xl border border-stone-border bg-sand px-6 py-4 text-sm font-medium text-ink">
              {detail.property.bedrooms !== null && (
                <span className="inline-flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-gold" /> {detail.property.bedrooms} Bedrooms
                </span>
              )}
              {detail.property.bathrooms !== null && (
                <span className="inline-flex items-center gap-2">
                  <Bath className="h-4 w-4 text-gold" /> {detail.property.bathrooms} Bathrooms
                </span>
              )}
              {detail.property.area_sqft !== null && (
                <span className="inline-flex items-center gap-2">
                  <Maximize2 className="h-4 w-4 text-gold" />{' '}
                  {detail.property.area_sqft.toLocaleString('en-IN')} sq.ft
                </span>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <h2 className="font-display text-3xl font-semibold text-ink">About this residence</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
              {detail.property.description || 'No detailed description provided by the seller yet.'}
            </p>
          </div>

          {/* Amenities */}
          {detail.amenities.length > 0 && (
            <div>
              <h2 className="font-display text-3xl font-semibold text-ink">Amenities</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {detail.amenities.map((amenity) => (
                  <div
                    key={amenity}
                    className="flex items-center gap-2.5 rounded-xl border border-stone-border bg-sand px-4 py-3 text-sm font-medium text-ink"
                  >
                    <Check className="h-4 w-4 text-gold" /> {amenity}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Videos */}
          {detail.videos.length > 0 && (
            <div>
              <h2 className="font-display text-3xl font-semibold text-ink">Video Tour</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {detail.videos.map((v) => (
                  <video
                    key={v.id}
                    src={resolveAssetUrl(v.url) ?? ''}
                    controls
                    className="w-full overflow-hidden rounded-2xl border border-stone-border bg-black"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Location Map */}
          <div>
            <h2 className="mb-4 font-display text-3xl font-semibold text-ink">Location</h2>
            <SinglePropertyMap
              lat={detail.location.lat}
              lng={detail.location.lng}
              title={detail.property.title}
              address={fullAddress}
              price={detail.property.price}
            />
          </div>

          {/* Reviews */}
          <div className="space-y-6 border-t border-stone-border pt-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-ink">
                Reviews & Ratings ({detail.ratingSummary.totalReviews})
              </h2>
              {detail.ratingSummary.totalReviews > 0 && (
                <Badge variant="gold" className="px-3 py-1 text-xs">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {detail.ratingSummary.averageRating.toFixed(1)} / 5
                </Badge>
              )}
            </div>

            {isAuthenticated && user?.role === 'BUYER' && (!myExistingReview || editingReviewId) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitReviewMutation.mutate();
                }}
                className="space-y-4 rounded-2xl border border-stone-border bg-sand p-5"
              >
                <p className="text-sm font-semibold text-ink">
                  {editingReviewId ? 'Edit your review' : 'Share your feedback'}
                </p>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={cn(
                          'h-6 w-6 transition',
                          star <= reviewRating ? 'fill-gold text-gold' : 'text-stone-border'
                        )}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share impressions about the location, quality, or amenities..."
                  className="w-full rounded-xl border border-stone-border bg-ivory p-3 text-sm text-ink focus:border-gold focus:outline-none"
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" isLoading={submitReviewMutation.isPending}>
                    {editingReviewId ? 'Update Review' : 'Submit Review'}
                  </Button>
                  {editingReviewId && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingReviewId(null);
                        setReviewComment('');
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            )}

            {detail.reviews.length === 0 ? (
              <p className="text-sm text-ink-muted">No visible reviews yet for this property.</p>
            ) : (
              <div className="space-y-4">
                {detail.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-stone-border bg-sand p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{rev.reviewer_name}</p>
                        <div className="mt-1 flex items-center gap-0.5 text-gold">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {rev.user_id === user?.id && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReviewId(rev.id);
                                setReviewRating(rev.rating);
                                setReviewComment(rev.comment ?? '');
                              }}
                              className="text-xs font-medium text-gold hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteReviewMutation.mutate(rev.id)}
                              className="text-red-600 hover:text-red-800"
                              aria-label="Delete review"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {isAuthenticated && rev.user_id !== user?.id && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await reviewsApi.flag(rev.id);
                                toast.success('Review flagged for moderation');
                                refetch();
                              } catch (err) {
                                toast.error(getApiErrorMessage(err));
                              }
                            }}
                            className="text-ink-muted hover:text-amber-600"
                            title="Flag review"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {rev.comment && (
                      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{rev.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Seller Action Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-5 rounded-3xl border border-stone-border bg-sand p-6 shadow-card">
            <div className="flex items-center gap-3.5 border-b border-stone-border pb-5">
              {detail.seller.avatar ? (
                <img
                  src={resolveAssetUrl(detail.seller.avatar) ?? ''}
                  alt={detail.seller.name}
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-gold/30"
                />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-soft font-display text-xl font-bold text-earth-deep">
                  {detail.seller.name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                  Active Seller
                </p>
                <p className="text-base font-semibold text-ink">{detail.seller.name}</p>
                {detail.seller.phone && (
                  <p className="flex items-center gap-1 text-xs text-ink-muted">
                    <Phone className="h-3 w-3" /> {detail.seller.phone}
                  </p>
                )}
              </div>
            </div>

            <Button className="w-full" size="lg" variant="gold" onClick={handleOpenInquiry}>
              <MessageSquare className="h-4 w-4" /> Contact Seller
            </Button>

            <Button
              className="w-full"
              size="lg"
              variant="outline"
              isLoading={toggleFavoriteMutation.isPending}
              onClick={handleFavoriteAction}
            >
              <Heart className={cn('h-4 w-4', isFavorited && 'fill-red-600 text-red-600')} />
              {isFavorited ? 'Saved in Favorites' : 'Save to Favorites'}
            </Button>
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similar.length > 0 && (
        <section className="mt-16 border-t border-stone-border pt-12">
          <h2 className="mb-6 font-display text-3xl font-semibold text-ink">
            Similar Residences in {detail.property.city}
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-6 top-6 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label="Close lightbox"
          >
            <X className="h-6 w-6" />
          </button>
          {images.length > 1 && (
            <button
              type="button"
              onClick={() => setActiveImageIdx((i) => (i - 1 + images.length) % images.length)}
              className="absolute left-6 rounded-full bg-white/15 p-3 text-white hover:bg-white/25"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          <img
            src={currentImg}
            alt={detail.property.title}
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain"
          />
          {images.length > 1 && (
            <button
              type="button"
              onClick={() => setActiveImageIdx((i) => (i + 1) % images.length)}
              className="absolute right-6 rounded-full bg-white/15 p-3 text-white hover:bg-white/25"
              aria-label="Next image"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}

      {/* Inquiry Modal */}
      <Modal
        open={inquiryModalOpen}
        onClose={() => setInquiryModalOpen(false)}
        title="Send an Inquiry"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createInquiryMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-ink-muted">
            Message <span className="font-semibold text-ink">{detail.seller.name}</span> about{' '}
            <span className="font-semibold text-ink">{detail.property.title}</span>.
          </p>
          <textarea
            rows={4}
            required
            minLength={5}
            value={inquiryMessage}
            onChange={(e) => setInquiryMessage(e.target.value)}
            placeholder="Hi, I would love to schedule a visit this weekend. Is the price negotiable?"
            className="w-full rounded-xl border border-stone-border bg-ivory p-3.5 text-sm text-ink focus:border-gold focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setInquiryModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="gold"
              isLoading={createInquiryMutation.isPending}
              disabled={inquiryMessage.trim().length < 5}
            >
              Send Inquiry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
