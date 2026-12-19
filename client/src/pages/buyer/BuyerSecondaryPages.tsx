import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Star } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { notificationsApi } from '@/api/services';
import { RealtimeChatWorkspace } from '@/components/RealtimeChatWorkspace';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { formatRelativeTime } from '@/lib/utils';

export function BuyerMessagesPage() {
  return <RealtimeChatWorkspace role="BUYER" />;
}

export function BuyerReviewsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Feedback</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">My Reviews</h1>
      </div>
      <EmptyState
        icon={<Star className="h-6 w-6" />}
        title="Manage reviews on property pages"
        description="The backend does not yet expose a buyer-wide GET /api/buyer/reviews endpoint. You can submit, edit, and delete your own reviews directly on each property detail page."
        action={<Link to="/properties"><Button variant="gold">Explore Properties</Button></Link>}
      />
    </div>
  );
}

export function BuyerNotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notifications', 'list', filter],
    queryFn: () =>
      notificationsApi.list({
        isRead: filter === 'unread' ? false : undefined,
        page: 1,
        limit: 50
      })
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['buyer', 'dashboard'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['buyer', 'dashboard'] });
      toast.success(`Marked ${count} notifications as read`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Updates</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Notifications</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-stone-border bg-sand p-0.5">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === f
                    ? 'bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            isLoading={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-60 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="You're all caught up"
          description="No notifications match your current filter."
        />
      ) : (
        <div className="divide-y divide-stone-border overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft">
          {data!.items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 p-5 ${
                !n.is_read ? 'bg-gold-soft/25 dark:bg-gold/5' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={n.is_read ? 'neutral' : 'gold'}>{n.type.replace(/_/g, ' ')}</Badge>
                  <span className="text-[11px] text-ink-muted">{formatRelativeTime(n.created_at)}</span>
                </div>
                <p className="text-sm text-ink">{n.message}</p>
              </div>
              {!n.is_read && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => markReadMutation.mutate(n.id)}
                >
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
