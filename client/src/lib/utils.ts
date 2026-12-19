import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { UserRole } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(value: number | string | null | undefined, compact = false): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 'Price on request';

  if (compact) {
    if (num >= 10_000_000) {
      return `₹${Number((num / 10_000_000).toFixed(2))} Cr`;
    }
    if (num >= 100_000) {
      return `₹${Number((num / 100_000).toFixed(1))} L`;
    }
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

export function formatCompactPriceMarker(value: number | string): string {
  const num = Number(value ?? 0);
  if (num >= 10_000_000) return `₹${Number((num / 10_000_000).toFixed(2))}Cr`;
  if (num >= 100_000) return `₹${Math.round(num / 100_000)}L`;
  return `₹${Math.round(num / 1000)}K`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function formatRelativeTime(value: string | null | undefined): string {
  if (!value) return '';
  const diffSec = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return formatDate(value);
}

const ASSET_BASE = (import.meta.env.VITE_ASSET_BASE_URL as string | undefined) ?? '';

export function resolveAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${ASSET_BASE.replace(/\/$/, '')}${url.startsWith('/') ? url : `/${url}`}`;
}

export function getDashboardPathForRole(role: UserRole): string {
  if (role === 'SELLER') return '/dashboard/seller';
  if (role === 'ADMIN') return '/dashboard/admin';
  return '/dashboard/buyer';
}

const FALLBACK_PROPERTY_IMAGE =
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80';

export function getPropertyImage(url: string | null | undefined): string {
  return resolveAssetUrl(url) ?? FALLBACK_PROPERTY_IMAGE;
}

const RECENTLY_VIEWED_KEY = 'haven_recently_viewed_v1';

export interface RecentlyViewedEntry {
  id: string;
  title: string;
  city: string | null;
  price: number;
  type: string;
  image: string | null;
  viewedAt: string;
}

export function recordRecentlyViewed(entry: Omit<RecentlyViewedEntry, 'viewedAt'>): void {
  try {
    const existing = getRecentlyViewed().filter((item) => item.id !== entry.id);
    const updated: RecentlyViewedEntry[] = [
      { ...entry, viewedAt: new Date().toISOString() },
      ...existing
    ].slice(0, 8);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecentlyViewed(): RecentlyViewedEntry[] {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
