import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react';
import { getApiErrorMessage } from '@/api/client';
import { favoritesApi, propertiesApi, searchApi } from '@/api/services';
import { PropertyCard } from '@/components/PropertyCard';
import { PropertyMap } from '@/components/PropertyMap';
import { Badge, Button, EmptyState, ErrorState, PropertyCardSkeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import type { PublicPropertySummary } from '@/types';

const AMENITY_OPTIONS = ['Gym', 'Parking', 'Pool', 'Security', 'Lift', 'Clubhouse', 'Power Backup', 'Garden'];
const PROPERTY_TYPES = ['APARTMENT', 'VILLA', 'HOUSE', 'PENTHOUSE', 'PLOT'];
const AI_SUGGESTIONS = [
  '3 BHK flat in Hyderabad under 80 lakhs with gym',
  'Villa in Bengaluru under 2 crore with pool',
  '2 BHK apartment in Pune with parking'
];
const RECENT_AI_KEY = 'haven_recent_ai_searches_v1';

function loadRecentAiSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_AI_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentAiSearch(query: string): string[] {
  const next = [query, ...loadRecentAiSearches().filter((q) => q !== query)].slice(0, 5);
  try {
    localStorage.setItem(RECENT_AI_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function ExplorePropertiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const initialAi = searchParams.get('ai') ?? '';
  const initialView = (searchParams.get('view') as 'grid' | 'list' | 'map' | null) ?? 'grid';

  const [view, setView] = useState<'grid' | 'list' | 'map'>(initialView);
  const [aiQuery, setAiQuery] = useState(initialAi);
  const [activeAiQuery, setActiveAiQuery] = useState(initialAi);
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [type, setType] = useState(searchParams.get('type') ?? '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') ?? '');
  const [bedrooms, setBedrooms] = useState(searchParams.get('bedrooms') ?? '');
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    searchParams.get('amenities')?.split(',').filter(Boolean) ?? []
  );
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>(
    (searchParams.get('sort') as 'newest' | 'price_asc' | 'price_desc' | null) ?? 'newest'
  );
  const [page, setPage] = useState(Number(searchParams.get('page') ?? 1));
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [recentAiSearches, setRecentAiSearches] = useState<string[]>(loadRecentAiSearches);

  const isAiMode = activeAiQuery.trim().length > 0;

  const standardQuery = useQuery({
    queryKey: [
      'properties',
      'search',
      { q, city, type, minPrice, maxPrice, bedrooms, selectedAmenities, sort, page }
    ],
    queryFn: () =>
      propertiesApi.search({
        q: q.trim() || undefined,
        city: city.trim() || undefined,
        type: type || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        bedrooms: bedrooms ? Number(bedrooms) : undefined,
        amenities: selectedAmenities.length > 0 ? selectedAmenities : undefined,
        sort,
        page,
        limit: view === 'map' ? 50 : 12
      }),
    enabled: !isAiMode
  });

  const aiSearchQuery = useQuery({
    queryKey: ['properties', 'ai-search', activeAiQuery, page],
    queryFn: () => searchApi.aiSearch(activeAiQuery, page, 12),
    enabled: isAiMode
  });

  const { data: favoritesData, refetch: refetchFavorites } = useQuery({
    queryKey: ['favorites', 'ids'],
    queryFn: () => favoritesApi.list(1, 100),
    enabled: isAuthenticated && user?.role === 'BUYER'
  });

  const favoriteIds = useMemo(
    () => new Set((favoritesData?.items ?? []).map((f) => f.property_id)),
    [favoritesData]
  );

  const items: PublicPropertySummary[] = isAiMode
    ? (aiSearchQuery.data?.results ?? [])
    : (standardQuery.data?.items ?? []);
  const pagination = isAiMode
    ? aiSearchQuery.data?.pagination
    : standardQuery.data?.pagination;
  const isLoading = isAiMode ? aiSearchQuery.isLoading : standardQuery.isLoading;
  const isError = isAiMode ? aiSearchQuery.isError : standardQuery.isError;
  const errorObj = isAiMode ? aiSearchQuery.error : standardQuery.error;

  const toggleAmenity = (amenity: string) => {
    setActiveAiQuery('');
    setPage(1);
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const runAiQueryText = (rawText: string) => {
    const cleaned = rawText.trim();
    setAiQuery(cleaned);
    setPage(1);
    setActiveAiQuery(cleaned);
    if (cleaned) {
      setRecentAiSearches(saveRecentAiSearch(cleaned));
    }
    const next = new URLSearchParams();
    if (cleaned) next.set('ai', cleaned);
    setSearchParams(next, { replace: true });
  };

  const handleRunAiSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runAiQueryText(aiQuery);
  };

  const handleClearFilters = () => {
    setAiQuery('');
    setActiveAiQuery('');
    setQ('');
    setCity('');
    setType('');
    setMinPrice('');
    setMaxPrice('');
    setBedrooms('');
    setSelectedAmenities([]);
    setSort('newest');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & AI Search Bar */}
      <div className="mb-8 space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            Property Discovery
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink sm:text-5xl">
            Explore Verified Residences
          </h1>
        </div>

        <form
          onSubmit={handleRunAiSearch}
          className="flex flex-col gap-3 rounded-2xl border border-stone-border bg-sand p-3 shadow-soft sm:flex-row sm:items-center"
        >
          <div className="flex flex-1 items-center gap-2.5 px-2">
            <Sparkles className="h-4 w-4 shrink-0 text-gold" />
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder='AI Search: "3 BHK apartment in Hyderabad under 80 lakhs with gym"'
              className="h-10 w-full bg-transparent text-sm text-ink placeholder:text-ink-muted/65 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            {isAiMode && (
              <Button type="button" variant="ghost" size="sm" onClick={handleClearFilters}>
                Clear AI
              </Button>
            )}
            <Button type="submit" variant="gold" size="md">
              <Sparkles className="h-4 w-4" /> AI Search
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-ink-muted">Try:</span>
          {AI_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => runAiQueryText(s)}
              className="rounded-full border border-stone-border bg-sand px-3 py-1 text-ink-muted transition hover:border-gold hover:text-gold"
            >
              {s}
            </button>
          ))}
          {recentAiSearches.length > 0 && (
            <>
              <span className="ml-2 font-semibold text-ink-muted">Recent:</span>
              {recentAiSearches.slice(0, 3).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => runAiQueryText(r)}
                  className="rounded-full border border-gold/40 bg-gold-soft/40 px-3 py-1 text-earth-deep transition hover:bg-gold hover:text-white dark:bg-gold/15 dark:text-gold-dark"
                >
                  {r}
                </button>
              ))}
            </>
          )}
        </div>

        {isAiMode && aiSearchQuery.data && (
          <div className="space-y-2 rounded-xl border border-gold/30 bg-gold-soft/40 px-4 py-3 text-sm text-ink dark:bg-gold/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-medium">{aiSearchQuery.data.summary}</p>
              {aiSearchQuery.data.usedFallback && (
                <Badge variant="warning">Keyword fallback active</Badge>
              )}
            </div>
            {Object.keys(aiSearchQuery.data.filters ?? {}).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-semibold text-ink-muted">Extracted filters:</span>
                {Object.entries(aiSearchQuery.data.filters).map(([k, v]) => (
                  <Badge key={k} variant="gold">
                    {k}: {Array.isArray(v) ? v.join(', ') : String(v)}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className={`lg:col-span-3 ${showFiltersMobile ? 'block' : 'hidden lg:block'}`}>
          <div className="sticky top-24 space-y-5 rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-ink">Filters</h2>
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Keyword</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => {
                      setActiveAiQuery('');
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Title or locality"
                    className="h-10 w-full rounded-xl border border-stone-border bg-ivory pl-9 pr-3 text-sm text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-muted">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setActiveAiQuery('');
                    setCity(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Hyderabad, Bengaluru..."
                  className="h-10 w-full rounded-xl border border-stone-border bg-ivory px-3 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Property Type</label>
                <select
                  value={type}
                  onChange={(e) => {
                    setActiveAiQuery('');
                    setType(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-xl border border-stone-border bg-ivory px-3 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  <option value="">All Types</option>
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt} value={pt}>{pt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Budget (INR)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={minPrice}
                    onChange={(e) => {
                      setActiveAiQuery('');
                      setMinPrice(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Min ₹"
                    className="h-10 w-full rounded-xl border border-stone-border bg-ivory px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={maxPrice}
                    onChange={(e) => {
                      setActiveAiQuery('');
                      setMaxPrice(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Max ₹"
                    className="h-10 w-full rounded-xl border border-stone-border bg-ivory px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Bedrooms (Min BHK)</label>
                <div className="flex flex-wrap gap-1.5">
                  {['', '1', '2', '3', '4'].map((b) => (
                    <button
                      key={b || 'any'}
                      type="button"
                      onClick={() => {
                        setActiveAiQuery('');
                        setBedrooms(b);
                        setPage(1);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        bedrooms === b
                          ? 'border-gold bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                          : 'border-stone-border bg-ivory text-ink-muted hover:border-gold'
                      }`}
                    >
                      {b ? `${b}+` : 'Any'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-ink-muted">Amenities</label>
                <div className="flex flex-wrap gap-1.5">
                  {AMENITY_OPTIONS.map((amenity) => {
                    const active = selectedAmenities.includes(amenity);
                    return (
                      <button
                        key={amenity}
                        type="button"
                        onClick={() => toggleAmenity(amenity)}
                        className={`rounded-full border px-3 py-1 text-xs transition ${
                          active
                            ? 'border-gold bg-gold text-white'
                            : 'border-stone-border bg-ivory text-ink-muted hover:border-gold'
                        }`}
                      >
                        {amenity}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="space-y-6 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden"
                onClick={() => setShowFiltersMobile((v) => !v)}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
              </Button>
              <p className="text-sm text-ink-muted">
                {pagination ? (
                  <>
                    Showing <span className="font-semibold text-ink">{items.length}</span> of{' '}
                    <span className="font-semibold text-ink">{pagination.total}</span> published properties
                  </>
                ) : (
                  'Discover properties'
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!isAiMode && (
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as 'newest' | 'price_asc' | 'price_desc');
                    setPage(1);
                  }}
                  aria-label="Sort properties"
                  className="h-9 rounded-full border border-stone-border bg-sand px-3 text-xs font-medium text-ink focus:border-gold focus:outline-none"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              )}

              <div className="flex rounded-full border border-stone-border bg-sand p-0.5">
                {[
                  { id: 'grid' as const, icon: LayoutGrid, label: 'Grid' },
                  { id: 'list' as const, icon: List, label: 'List' },
                  { id: 'map' as const, icon: MapIcon, label: 'Map' }
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setView(opt.id)}
                      aria-label={`${opt.label} view`}
                      className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium transition ${
                        view === opt.id
                          ? 'bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <PropertyCardSkeleton key={idx} />
              ))}
            </div>
          ) : isError ? (
            <ErrorState
              description={getApiErrorMessage(errorObj, 'Could not load properties.')}
              onRetry={() => (isAiMode ? aiSearchQuery.refetch() : standardQuery.refetch())}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="No matching residences"
              description="Try adjusting your city, budget range, BHK count, or selected amenities."
              action={<Button variant="outline" onClick={handleClearFilters}>Clear All Filters</Button>}
            />
          ) : view === 'map' ? (
            <div className="space-y-6">
              <PropertyMap properties={items} heightClass="h-[520px]" />
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.slice(0, 6).map((p) => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    isFavorited={favoriteIds.has(p.id)}
                    onFavoriteChange={() => refetchFavorites()}
                  />
                ))}
              </div>
            </div>
          ) : view === 'list' ? (
            <div className="space-y-5">
              {items.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  layout="list"
                  isFavorited={favoriteIds.has(p.id)}
                  onFavoriteChange={() => refetchFavorites()}
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  isFavorited={favoriteIds.has(p.id)}
                  onFavoriteChange={() => refetchFavorites()}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && view !== 'map' && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <span className="text-xs font-medium text-ink-muted">
                Page <span className="text-ink">{page}</span> of{' '}
                <span className="text-ink">{pagination.totalPages}</span>
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
