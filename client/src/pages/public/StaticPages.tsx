import { Link } from 'react-router-dom';
import { Building2, Mail, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-14 px-4 py-16 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Our Philosophy</p>
        <h1 className="mt-2 font-display text-5xl font-semibold text-ink">
          Thoughtful real estate discovery for modern India.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
          Haven replaces noisy portals with a calm, curated marketplace powered by structured AI search, transparent listing verification, and direct buyer-seller conversations.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {[
          { icon: ShieldCheck, title: 'Strict Visibility', body: 'Every public property requires a PUBLISHED listing owned by an ACTIVE seller.' },
          { icon: Sparkles, title: 'Grounded AI', body: 'Natural-language queries extract lakhs/crores and amenities safely via Zod whitelists.' },
          { icon: Building2, title: 'Major Indian Cities', body: 'Curated coverage across Hyderabad, Bengaluru, Mumbai, Delhi, and Pune.' }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
              <Icon className="h-6 w-6 text-gold" />
              <h2 className="mt-4 font-display text-2xl font-semibold text-ink">{item.title}</h2>
              <p className="mt-2 text-sm text-ink-muted">{item.body}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Get in Touch</p>
      <h1 className="mt-2 font-display text-5xl font-semibold text-ink">Contact Haven</h1>
      <p className="mt-3 text-sm text-ink-muted">
        For property-specific questions, please sign in and use the Contact Seller inquiry flow on any listing page.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-border bg-sand p-6">
          <Mail className="h-5 w-5 text-gold" />
          <p className="mt-3 text-sm font-semibold text-ink">Email</p>
          <p className="mt-1 text-sm text-ink-muted">support@haven-marketplace.example</p>
        </div>
        <div className="rounded-2xl border border-stone-border bg-sand p-6">
          <MapPin className="h-5 w-5 text-gold" />
          <p className="mt-3 text-sm font-semibold text-ink">Headquarters</p>
          <p className="mt-1 text-sm text-ink-muted">Financial District, Hyderabad, Telangana</p>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-16 sm:px-6">
      <h1 className="font-display text-5xl font-semibold text-ink">Privacy Policy</h1>
      <p className="text-sm leading-relaxed text-ink-muted">
        Haven stores account details (name, lowercase email, role, phone, avatar, and bcrypt-hashed passwords) securely in PostgreSQL. Access tokens are short-lived and refresh tokens are delivered via httpOnly cookies.
      </p>
      <p className="text-sm leading-relaxed text-ink-muted">
        User inquiries and chat messages are restricted strictly to the participating buyer, seller, and platform administrators. We never expose API keys or password hashes to client browsers.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-16 sm:px-6">
      <h1 className="font-display text-5xl font-semibold text-ink">Terms & Conditions</h1>
      <p className="text-sm leading-relaxed text-ink-muted">
        Sellers agree to publish accurate property information with at least one authentic image. Flagged listings or reviews may be unpublished or hidden by Haven administrators pending moderation.
      </p>
      <p className="text-sm leading-relaxed text-ink-muted">
        AI search summaries and assistant responses are informational tools grounded in live published listings; always verify legal title, pricing, and property documents independently prior to any transaction.
      </p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">404</p>
      <h1 className="mt-3 font-display text-5xl font-semibold text-ink">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        The residence or page you are looking for does not exist or has been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/"><Button variant="outline">Back Home</Button></Link>
        <Link to="/properties"><Button>Explore Properties</Button></Link>
      </div>
    </div>
  );
}

export function UpcomingDashboardPlaceholder({ role }: { role: 'SELLER' | 'ADMIN' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">
        {role} Workspace
      </p>
      <h1 className="mt-3 font-display text-5xl font-semibold text-ink">
        Coming in the next frontend phase
      </h1>
      <p className="mt-3 max-w-md text-sm text-ink-muted">
        Authentication and role-based redirection are active. The full {role.toLowerCase()} dashboard UI is scheduled for Phase 2+.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/properties"><Button>Browse Public Properties</Button></Link>
        <Link to="/"><Button variant="outline">Back Home</Button></Link>
      </div>
    </div>
  );
}
