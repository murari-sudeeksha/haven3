import type { AnalyticsSnapshot, AnalyticsTracker } from './analyticsTracker.interface';

/**
 * In-memory analytics adapter.
 *
 * NOTE: The existing Supabase schema has no search/view analytics tables.
 * Counters reset when the server process restarts unless persistent storage
 * (e.g., Optional SQL B `search_logs`) is added later.
 */
class InMemoryAnalyticsTracker implements AnalyticsTracker {
  private totalSearches = 0;
  private totalPropertyViews = 0;
  private totalFavoritesAdded = 0;
  private totalInquiriesCreated = 0;
  private readonly searchTerms = new Map<string, number>();
  private readonly propertyViews = new Map<string, number>();
  private startedAt = new Date().toISOString();

  recordSearch(term?: string): void {
    this.totalSearches += 1;
    const normalized = term?.trim().toLowerCase();
    if (normalized && normalized.length >= 2 && normalized.length <= 120) {
      this.searchTerms.set(normalized, (this.searchTerms.get(normalized) ?? 0) + 1);
    }
  }

  recordPropertyView(propertyId: string): void {
    this.totalPropertyViews += 1;
    this.propertyViews.set(propertyId, (this.propertyViews.get(propertyId) ?? 0) + 1);
  }

  recordFavoriteAdded(_propertyId: string): void {
    this.totalFavoritesAdded += 1;
  }

  recordInquiryCreated(_propertyId: string): void {
    this.totalInquiriesCreated += 1;
  }

  getSnapshot(topLimit = 10): AnalyticsSnapshot {
    const popularSearchTerms = [...this.searchTerms.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, topLimit)
      .map(([term, count]) => ({ term, count }));

    const topViewedProperties = [...this.propertyViews.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, topLimit)
      .map(([propertyId, views]) => ({ propertyId, views }));

    return {
      totalSearches: this.totalSearches,
      totalPropertyViews: this.totalPropertyViews,
      totalFavoritesAdded: this.totalFavoritesAdded,
      totalInquiriesCreated: this.totalInquiriesCreated,
      popularSearchTerms,
      topViewedProperties,
      startedAt: this.startedAt,
      isPersistent: false,
      notice:
        'In-memory analytics reset when the server restarts unless persistent storage is configured.'
    };
  }

  reset(): void {
    this.totalSearches = 0;
    this.totalPropertyViews = 0;
    this.totalFavoritesAdded = 0;
    this.totalInquiriesCreated = 0;
    this.searchTerms.clear();
    this.propertyViews.clear();
    this.startedAt = new Date().toISOString();
  }
}

export const analyticsTracker: AnalyticsTracker = new InMemoryAnalyticsTracker();
