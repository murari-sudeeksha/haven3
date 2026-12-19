export interface PopularSearchTerm {
  term: string;
  count: number;
}

export interface AnalyticsSnapshot {
  totalSearches: number;
  totalPropertyViews: number;
  totalFavoritesAdded: number;
  totalInquiriesCreated: number;
  popularSearchTerms: PopularSearchTerm[];
  topViewedProperties: Array<{ propertyId: string; views: number }>;
  startedAt: string;
  isPersistent: false;
  notice: string;
}

export interface AnalyticsTracker {
  recordSearch(term?: string): void;
  recordPropertyView(propertyId: string): void;
  recordFavoriteAdded(propertyId: string): void;
  recordInquiryCreated(propertyId: string): void;
  getSnapshot(topLimit?: number): AnalyticsSnapshot;
  reset(): void;
}
