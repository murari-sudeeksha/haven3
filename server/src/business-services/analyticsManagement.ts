import { analyticsRepository } from '../data-access/analyticsRepository';
import { analyticsTracker } from '../integrations/analytics/inMemoryAnalyticsTracker';

export const analyticsManagement = {
  async getAdminOverview() {
    const dbMetrics = await analyticsRepository.getAdminOverviewMetrics();
    const activity = analyticsTracker.getSnapshot(10);

    return {
      users: {
        total: dbMetrics.totalUsers,
        buyers: dbMetrics.totalBuyers,
        sellers: dbMetrics.totalSellers,
        admins: dbMetrics.totalAdmins,
        active: dbMetrics.activeUsers,
        inactive: dbMetrics.inactiveUsers
      },
      properties: {
        total: dbMetrics.totalProperties
      },
      listingsByStatus: dbMetrics.listingsByStatus,
      totalPublishedListings: dbMetrics.listingsByStatus.PUBLISHED,
      totalInquiries: dbMetrics.totalInquiries,
      moderationQueue: {
        flaggedListings: dbMetrics.listingsByStatus.FLAGGED,
        flaggedReviews: dbMetrics.flaggedReviews
      },
      platformActivity: {
        totalSearches: activity.totalSearches,
        totalPropertyViews: activity.totalPropertyViews,
        totalFavoritesAdded: activity.totalFavoritesAdded,
        totalInquiriesCreated: activity.totalInquiriesCreated,
        popularSearchTerms: activity.popularSearchTerms,
        startedAt: activity.startedAt
      },
      analyticsNotice: activity.notice
    };
  },

  async getAdminReports(days = 30) {
    const [overview, reports] = await Promise.all([
      analyticsRepository.getAdminOverviewMetrics(),
      analyticsRepository.getAdminReportsMetrics(days)
    ]);
    const activity = analyticsTracker.getSnapshot(10);

    return {
      userStatistics: {
        total: overview.totalUsers,
        buyers: overview.totalBuyers,
        sellers: overview.totalSellers,
        admins: overview.totalAdmins,
        active: overview.activeUsers,
        inactive: overview.inactiveUsers
      },
      buyersVsSellers: {
        buyers: overview.totalBuyers,
        sellers: overview.totalSellers
      },
      listingsByCity: reports.listingsByCity,
      publishedVsUnpublished: reports.publishedVsUnpublished,
      inquiriesOverTime: reports.inquiriesOverTime,
      topPropertiesByFavorites: reports.topPropertiesByFavorites,
      topPropertiesByInquiries: reports.topPropertiesByInquiries,
      popularSearchTerms: activity.popularSearchTerms,
      platformActivity: {
        totalSearches: activity.totalSearches,
        totalPropertyViews: activity.totalPropertyViews,
        totalFavoritesAdded: activity.totalFavoritesAdded,
        totalInquiriesCreated: activity.totalInquiriesCreated,
        topViewedProperties: activity.topViewedProperties,
        startedAt: activity.startedAt,
        isPersistent: activity.isPersistent
      },
      analyticsNotice: activity.notice
    };
  }
};
