import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building,
  CheckCircle2,
  MapPin,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  Star
} from 'lucide-react';
import { propertiesApi, favoritesApi } from '@/api/services';
import { PropertyCard } from '@/components/PropertyCard';
import { PropertyMap } from '@/components/PropertyMap';
import { Badge, Button, EmptyState, PropertyCardSkeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';

const CITIES = [
  {
    name: 'Hyderabad',
    tagline: 'HITEC City, Jubilee Hills & Kokapet',
    image: 'https://images.unsplash.com/photo-1582407947304-fd86f028f716?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Bengaluru',
    tagline: 'Indiranagar, Whitefield & Koramangala',
    image: 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Mumbai',
    tagline: 'Bandra West, Worli & Powai',
    image: 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Delhi',
    tagline: 'Vasant Kunj, Saket & Hauz Khas',
    image: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Pune',
    tagline: 'Koregaon Park, Baner & Kharadi',
    image: 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=800&q=80'
  }
];

const CATEGORIES = [
  { type: 'APARTMENT', label: 'Apartments', desc: 'Modern urban residences' },
  { type: 'VILLA', label: 'Villas', desc: 'Gated luxury estates' },
  { type: 'PENTHOUSE', label: 'Penthouses', desc: 'Skyline signature homes' },
  { type: 'HOUSE', label: 'Independent Houses', desc: 'Private family plots' }
];

export function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [searchMode, setSearchMode] = useState<'ai' | 'standard'>('ai');
  const [queryText, setQueryText] = useState('');
  const [city, setCity] = useState('');
  const [propertyType, setPropertyType] = useState('');

  const { data: featuredData, isLoading: featuredLoading, isError: featuredError } = useQuery({
    queryKey: ['properties', 'featured'],
    queryFn: () => propertiesApi.getFeatured(6)
  });

  const { data: favoritesData } = useQuery({
    queryKey: ['favorites', 'ids'],
    queryFn: () => favoritesApi.list(1, 100),
    enabled: isAuthenticated && user?.role === 'BUYER'
  });

  const favoriteIds = useMemo(
    () => new Set((favoritesData?.items ?? []).map((f) => f.property_id)),
    [favoritesData]
  );

  // Pull genuine visible reviews only from the first featured property that has reviews
  const reviewedProperty = featuredData?.items.find((p) => p.review_count > 0);
  const { data: reviewData } = useQuery({
    queryKey: ['home-genuine-reviews', reviewedProperty?.id],
    queryFn: () => propertiesApi.getDetail(reviewedProperty!.id),
    enabled: Boolean(reviewedProperty)
  });

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchMode === 'ai' && queryText.trim()) {
      params.set('ai', queryText.trim());
    } else {
      if (queryText.trim()) params.set('q', queryText.trim());
      if (city.trim()) params.set('city', city.trim());
      if (propertyType) params.set('type', propertyType);
    }
    navigate(`/properties?${params.toString()}`);
  };

  return (
    <div className="bg-ivory">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-stone-border">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85"
            alt="Architectural luxury home"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-earth-deep/65" />
        </div>

        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-4 py-24 text-center sm:px-6 lg:px-8 lg:py-32">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-3xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-earth-deep/50 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> AI-Powered Indian Real Estate
            </span>
            <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.08] text-white sm:text-6xl lg:text-7xl">
              Find a home that speaks to how you live.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ivory/85 sm:text-lg">
              Explore curated, published residences across India with natural-language AI search, verified active sellers, and interactive map discovery.
            </p>
          </motion.div>

          {/* Search Card */}
          <motion.form
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            onSubmit={handleHeroSearch}
            className="mt-10 w-full max-w-4xl rounded-3xl border border-white/20 bg-ivory/95 p-4 text-left shadow-elevated backdrop-blur-md dark:bg-sand/95 sm:p-5"
          >
            <div className="mb-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchMode('ai')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  searchMode === 'ai'
                    ? 'bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                    : 'text-ink-muted hover:bg-cream'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" /> AI Search
              </button>
              <button
                type="button"
                onClick={() => setSearchMode('standard')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  searchMode === 'standard'
                    ? 'bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                    : 'text-ink-muted hover:bg-cream'
                }`}
              >
                <Search className="h-3.5 w-3.5" /> Traditional Filters
              </button>
            </div>

            {searchMode === 'ai' ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder='Try: "3 BHK flat in Hyderabad under 80 lakhs near metro with a gym"'
                  className="h-12 flex-1 rounded-2xl border border-stone-border bg-sand px-5 text-sm text-ink placeholder:text-ink-muted/65 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                />
                <Button type="submit" variant="gold" size="lg" className="rounded-2xl px-8">
                  <Sparkles className="h-4 w-4" /> Search with AI
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Keyword or locality"
                  className="h-12 rounded-2xl border border-stone-border bg-sand px-4 text-sm text-ink focus:border-gold focus:outline-none"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City (e.g., Pune)"
                  className="h-12 rounded-2xl border border-stone-border bg-sand px-4 text-sm text-ink focus:border-gold focus:outline-none"
                />
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="h-12 rounded-2xl border border-stone-border bg-sand px-4 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  <option value="">All Property Types</option>
                  <option value="APARTMENT">Apartment</option>
                  <option value="VILLA">Villa</option>
                  <option value="PENTHOUSE">Penthouse</option>
                  <option value="HOUSE">House</option>
                  <option value="PLOT">Plot</option>
                </select>
                <Button type="submit" size="lg" className="h-12 rounded-2xl">
                  <Search className="h-4 w-4" /> Search
                </Button>
              </div>
            )}
          </motion.form>
        </div>
      </section>

      {/* FEATURED PROPERTIES */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
              Signature Collection
            </p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-ink sm:text-5xl">
              Featured Residences
            </h2>
          </div>
          <Link
            to="/properties"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-gold"
          >
            View all properties <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {featuredLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <PropertyCardSkeleton key={i} />
            ))}
          </div>
        ) : featuredError ? (
          <EmptyState
            icon={<Building className="h-6 w-6" />}
            title="Live listings unavailable"
            description="Start the Haven backend with a configured Supabase database to display live published residences."
            action={<Link to="/properties"><Button variant="outline">Open Explore Page</Button></Link>}
          />
        ) : (featuredData?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={<Building className="h-6 w-6" />}
            title="No published listings yet"
            description="Once sellers publish listings with photos, they will automatically appear here."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredData!.items.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                isFavorited={favoriteIds.has(property.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* EXPLORE BY CITY */}
      <section className="border-y border-stone-border bg-cream/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
              Destinations
            </p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-ink">
              Explore by City
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {CITIES.map((item) => (
              <Link
                key={item.name}
                to={`/properties?city=${encodeURIComponent(item.name)}`}
                className="group relative h-72 overflow-hidden rounded-2xl shadow-soft"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-earth-deep/90 via-earth-deep/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <p className="font-display text-2xl font-semibold">{item.name}</p>
                  <p className="mt-0.5 text-xs text-ivory/80">{item.tagline}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORIES & HOW AI WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
              Property Categories
            </p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-ink">
              Tailored to your chapter
            </h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {CATEGORIES.map((cat) => (
                <Link
                  key={cat.type}
                  to={`/properties?type=${cat.type}`}
                  className="flex items-center justify-between rounded-2xl border border-stone-border bg-sand px-5 py-4 transition hover:border-gold hover:shadow-soft"
                >
                  <div>
                    <p className="font-display text-2xl font-semibold text-ink">{cat.label}</p>
                    <p className="text-xs text-ink-muted">{cat.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gold" />
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-stone-border bg-sand p-8 shadow-soft sm:p-10">
              <Badge variant="gold">How Haven AI Works</Badge>
              <h2 className="mt-4 font-display text-4xl font-semibold text-ink">
                Speak naturally. Search precisely.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                Haven translates everyday Indian real-estate language — including lakhs, crores, BHK counts, and amenities — into verified, parameterized PostgreSQL queries.
              </p>

              <div className="mt-8 grid gap-5 sm:grid-cols-3">
                {[
                  {
                    step: '01',
                    title: 'Describe your home',
                    text: 'Type budgets in lakhs or crores, preferred city, bedrooms, and lifestyle amenities.'
                  },
                  {
                    step: '02',
                    title: 'Safe AI extraction',
                    text: 'Gemini extracts structured JSON filters validated by Zod against strict whitelists.'
                  },
                  {
                    step: '03',
                    title: 'Verified matches',
                    text: 'Only PUBLISHED listings from ACTIVE sellers appear — with automatic keyword fallback.'
                  }
                ].map((s) => (
                  <div key={s.step} className="rounded-2xl bg-cream/70 p-5">
                    <p className="font-display text-3xl font-bold text-gold">{s.step}</p>
                    <h3 className="mt-2 font-sans text-sm font-semibold text-ink">{s.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{s.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MAP DISCOVERY PREVIEW */}
      <section className="border-y border-stone-border bg-cream/50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                Interactive Geography
              </p>
              <h2 className="mt-2 font-display text-4xl font-semibold text-ink">
                Discover on the Map
              </h2>
            </div>
            <Link to="/properties?view=map">
              <Button variant="outline">
                <MapPin className="h-4 w-4 text-gold" /> Open Full Map View
              </Button>
            </Link>
          </div>
          <PropertyMap properties={featuredData?.items ?? []} heightClass="h-[420px]" />
        </div>
      </section>

      {/* WHY CHOOSE HAVEN */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            The Haven Standard
          </p>
          <h2 className="mt-2 font-display text-4xl font-semibold text-ink sm:text-5xl">
            Why Choose Haven
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: 'Verified Visibility Rules',
              text: 'Public search strictly exposes PUBLISHED listings owned by ACTIVE sellers — drafts and flagged listings stay hidden.'
            },
            {
              icon: Sparkles,
              title: 'Grounded AI Intelligence',
              text: 'Natural-language search and the floating assistant only recommend real database records, never invented homes.'
            },
            {
              icon: MessageSquareText,
              title: 'Direct Buyer–Seller Dialogue',
              text: 'Submit structured inquiries, track status from OPEN to RESOLVED, and chat securely within inquiry rooms.'
            }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-stone-border bg-sand p-7 shadow-soft"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold-soft text-gold">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-2xl font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* GENUINE REVIEWS ONLY */}
      {reviewData && reviewData.reviews.length > 0 && (
        <section className="border-t border-stone-border bg-cream/40 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                Verified Feedback
              </p>
              <h2 className="mt-2 font-display text-4xl font-semibold text-ink">
                Voices from Buyers
              </h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {reviewData.reviews.slice(0, 3).map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft"
                >
                  <div className="flex items-center gap-1 text-gold">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-ink">
                    "{rev.comment ?? 'Rated this property positively.'}"
                  </p>
                  <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <CheckCircle2 className="h-3.5 w-3.5 text-earth-sage" />
                    {rev.reviewer_name} · {reviewData.property.title}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SELLER CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-earth-deep p-10 text-ivory shadow-elevated sm:p-14">
          <div className="grid items-center gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-dark">
                For Homeowners & Developers
              </p>
              <h2 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-5xl">
                Ready to showcase your residence to serious buyers?
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-ivory/80">
                Create rich property drafts with photos and videos, publish when ready, and respond directly to qualified inquiries.
              </p>
            </div>
            <div className="flex lg:justify-end">
              <Link to="/register?role=SELLER">
                <Button variant="gold" size="lg">
                  List Your Property <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
