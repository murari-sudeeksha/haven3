import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  CheckCheck,
  Info,
  MessageSquare,
  Send,
  Star
} from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { notificationsApi } from '@/api/services';
import { formatRelativeTime } from '@/lib/utils';

function getNotificationIcon(type: string) {
  switch (type) {
    case 'NEW_INQUIRY':
      return <Send className="h-3.5 w-3.5 text-gold" />;
    case 'NEW_CHAT_MESSAGE':
      return <MessageSquare className="h-3.5 w-3.5 text-earth-sage" />;
    case 'NEW_REVIEW':
      return <Star className="h-3.5 w-3.5 text-gold" />;
    case 'LISTING_PUBLISHED':
    case 'PROPERTY_UPDATE':
      return <Building2 className="h-3.5 w-3.5 text-gold" />;
    default:
      return <Info className="h-3.5 w-3.5 text-ink-muted" />;
  }
}

export function NotificationBellDropdown({
  notificationsPath
}: {
  notificationsPath: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadCount,
    refetchInterval: 30_000
  });

  const { data: recentData, isLoading } = useQuery({
    queryKey: ['notifications', 'dropdown'],
    queryFn: () => notificationsApi.list({ page: 1, limit: 6 }),
    enabled: open
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All notifications marked as read');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-stone-border bg-sand text-ink transition hover:border-gold hover:text-gold"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-elevated">
          <div className="flex items-center justify-between border-b border-stone-border px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wider text-ink">Notifications</p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-stone-border">
            {isLoading ? (
              <p className="p-4 text-center text-xs text-ink-muted">Loading…</p>
            ) : (recentData?.items.length ?? 0) === 0 ? (
              <p className="p-6 text-center text-xs text-ink-muted">You are all caught up.</p>
            ) : (
              recentData!.items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 px-4 py-3 text-xs ${
                    !n.is_read ? 'bg-gold-soft/25 dark:bg-gold/10' : ''
                  }`}
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream">
                    {getNotificationIcon(n.type)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="leading-relaxed text-ink">{n.message}</p>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-ink-muted">
                      <span>{formatRelativeTime(n.created_at)}</span>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(n.id)}
                          className="font-semibold text-gold hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-stone-border px-4 py-2.5 text-center">
            <Link
              to={notificationsPath}
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-gold hover:underline"
            >
              View all notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
