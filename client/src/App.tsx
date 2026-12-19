import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PageLoader } from '@/components/ui';
import { AdminDashboardLayout } from '@/layouts/AdminDashboardLayout';
import { BuyerDashboardLayout } from '@/layouts/BuyerDashboardLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { SellerDashboardLayout } from '@/layouts/SellerDashboardLayout';

// Lazy-loaded pages for optimal initial bundle splitting
const HomePage = lazy(() => import('@/pages/public/HomePage').then((m) => ({ default: m.HomePage })));
const ExplorePropertiesPage = lazy(() => import('@/pages/public/ExplorePropertiesPage').then((m) => ({ default: m.ExplorePropertiesPage })));
const PropertyDetailPage = lazy(() => import('@/pages/public/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })));
const AboutPage = lazy(() => import('@/pages/public/StaticPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('@/pages/public/StaticPages').then((m) => ({ default: m.ContactPage })));
const PrivacyPage = lazy(() => import('@/pages/public/StaticPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('@/pages/public/StaticPages').then((m) => ({ default: m.TermsPage })));
const NotFoundPage = lazy(() => import('@/pages/public/StaticPages').then((m) => ({ default: m.NotFoundPage })));

const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/AuthUtilityPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/auth/AuthUtilityPages').then((m) => ({ default: m.ResetPasswordPage })));
const UnauthorizedPage = lazy(() => import('@/pages/auth/AuthUtilityPages').then((m) => ({ default: m.UnauthorizedPage })));

const BuyerOverviewPage = lazy(() => import('@/pages/buyer/BuyerOverviewPage').then((m) => ({ default: m.BuyerOverviewPage })));
const BuyerFavoritesPage = lazy(() => import('@/pages/buyer/BuyerFavoritesPage').then((m) => ({ default: m.BuyerFavoritesPage })));
const BuyerInquiriesPage = lazy(() => import('@/pages/buyer/BuyerInquiriesPage').then((m) => ({ default: m.BuyerInquiriesPage })));
const BuyerMessagesPage = lazy(() => import('@/pages/buyer/BuyerSecondaryPages').then((m) => ({ default: m.BuyerMessagesPage })));
const BuyerReviewsPage = lazy(() => import('@/pages/buyer/BuyerSecondaryPages').then((m) => ({ default: m.BuyerReviewsPage })));
const BuyerNotificationsPage = lazy(() => import('@/pages/buyer/BuyerSecondaryPages').then((m) => ({ default: m.BuyerNotificationsPage })));
const BuyerProfilePage = lazy(() => import('@/pages/buyer/BuyerProfileSettingsPages').then((m) => ({ default: m.BuyerProfilePage })));
const BuyerSettingsPage = lazy(() => import('@/pages/buyer/BuyerProfileSettingsPages').then((m) => ({ default: m.BuyerSettingsPage })));

const SellerOverviewPage = lazy(() => import('@/pages/seller/SellerOverviewPage').then((m) => ({ default: m.SellerOverviewPage })));
const SellerAnalyticsPage = lazy(() => import('@/pages/seller/SellerAnalyticsPage').then((m) => ({ default: m.SellerAnalyticsPage })));
const SellerPropertiesPage = lazy(() => import('@/pages/seller/SellerPropertiesPage').then((m) => ({ default: m.SellerPropertiesPage })));
const SellerPropertyFormPage = lazy(() => import('@/pages/seller/SellerPropertyFormPage').then((m) => ({ default: m.SellerPropertyFormPage })));
const SellerPropertyMediaPage = lazy(() => import('@/pages/seller/SellerPropertyMediaPage').then((m) => ({ default: m.SellerPropertyMediaPage })));
const SellerInquiriesPage = lazy(() => import('@/pages/seller/SellerInquiriesReviewsPages').then((m) => ({ default: m.SellerInquiriesPage })));
const SellerMessagesPage = lazy(() => import('@/pages/seller/SellerInquiriesReviewsPages').then((m) => ({ default: m.SellerMessagesPlaceholderPage })));
const SellerReviewsPage = lazy(() => import('@/pages/seller/SellerInquiriesReviewsPages').then((m) => ({ default: m.SellerReviewsPage })));

const AdminOverviewPage = lazy(() => import('@/pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })));
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminListingsPage = lazy(() => import('@/pages/admin/AdminListingsModerationPages').then((m) => ({ default: m.AdminListingsPage })));
const AdminModerationPage = lazy(() => import('@/pages/admin/AdminListingsModerationPages').then((m) => ({ default: m.AdminModerationPage })));
const AdminReviewsPage = lazy(() => import('@/pages/admin/AdminListingsModerationPages').then((m) => ({ default: m.AdminReviewsPage })));
const AdminAnalyticsPage = lazy(() => import('@/pages/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })));

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Independent Buyer Dashboard */}
          <Route
            path="/dashboard/buyer"
            element={
              <ProtectedRoute allowedRoles={['BUYER']}>
                <BuyerDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<BuyerOverviewPage />} />
            <Route path="favorites" element={<BuyerFavoritesPage />} />
            <Route path="inquiries" element={<BuyerInquiriesPage />} />
            <Route path="messages" element={<BuyerMessagesPage />} />
            <Route path="reviews" element={<BuyerReviewsPage />} />
            <Route path="notifications" element={<BuyerNotificationsPage />} />
            <Route path="profile" element={<BuyerProfilePage />} />
            <Route path="settings" element={<BuyerSettingsPage />} />
          </Route>

          {/* Independent Seller Dashboard */}
          <Route
            path="/dashboard/seller"
            element={
              <ProtectedRoute allowedRoles={['SELLER']}>
                <SellerDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<SellerOverviewPage />} />
            <Route path="analytics" element={<SellerAnalyticsPage />} />
            <Route path="properties" element={<SellerPropertiesPage />} />
            <Route path="properties/new" element={<SellerPropertyFormPage />} />
            <Route path="properties/:id/edit" element={<SellerPropertyFormPage />} />
            <Route path="properties/:id/media" element={<SellerPropertyMediaPage />} />
            <Route path="listings" element={<SellerPropertiesPage />} />
            <Route path="inquiries" element={<SellerInquiriesPage />} />
            <Route path="messages" element={<SellerMessagesPage />} />
            <Route path="reviews" element={<SellerReviewsPage />} />
            <Route path="notifications" element={<BuyerNotificationsPage />} />
            <Route path="profile" element={<BuyerProfilePage />} />
            <Route path="settings" element={<BuyerSettingsPage />} />
          </Route>

          {/* Independent Admin Dashboard */}
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="listings" element={<AdminListingsPage />} />
            <Route path="moderation" element={<AdminModerationPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="notifications" element={<BuyerNotificationsPage />} />
            <Route path="profile" element={<BuyerProfilePage />} />
            <Route path="settings" element={<BuyerSettingsPage />} />
          </Route>

          {/* Public Website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/properties" element={<ExplorePropertiesPage />} />
            <Route path="/properties/:id" element={<PropertyDetailPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
