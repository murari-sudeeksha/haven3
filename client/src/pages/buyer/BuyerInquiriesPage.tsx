import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { inquiriesApi } from '@/api/services';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { formatINR, formatRelativeTime } from '@/lib/utils';
import type { InquiryStatus } from '@/types';

export function BuyerInquiriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | InquiryStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['inquiries', 'buyer', statusFilter],
    queryFn: () =>
      inquiriesApi.listBuyer({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page: 1,
        limit: 50
      })
  });

  const activeInquiryId = selectedId ?? data?.items[0]?.id ?? null;

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['inquiries', 'detail', activeInquiryId],
    queryFn: () => inquiriesApi.getDetail(activeInquiryId!),
    enabled: Boolean(activeInquiryId)
  });

  const sendMessageMutation = useMutation({
    mutationFn: () => inquiriesApi.sendMessage(activeInquiryId!, replyText.trim()),
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['inquiries', 'detail', activeInquiryId] });
      queryClient.invalidateQueries({ queryKey: ['inquiries', 'buyer'] });
      toast.success('Reply sent');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Conversations</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">My Inquiries</h1>
        </div>
        <div className="flex gap-1.5 rounded-full border border-stone-border bg-sand p-1">
          {(['ALL', 'OPEN', 'RESOLVED'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(s);
                setSelectedId(null);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === s
                  ? 'bg-earth-deep text-ivory dark:bg-gold dark:text-earth-deep'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="No inquiries yet"
          description="Send an inquiry from any property details page to connect directly with the seller."
          action={<Link to="/properties"><Button variant="gold">Browse Residences</Button></Link>}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {data!.items.map((inq) => (
              <button
                key={inq.id}
                type="button"
                onClick={() => setSelectedId(inq.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  activeInquiryId === inq.id
                    ? 'border-gold bg-gold-soft/40 dark:bg-gold/10'
                    : 'border-stone-border bg-sand hover:border-gold/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-sm font-semibold text-ink">{inq.property_title}</p>
                  <Badge variant={inq.status === 'OPEN' ? 'success' : 'neutral'}>{inq.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Seller: {inq.seller_name} · {formatINR(inq.property_price, true)}
                </p>
                <p className="mt-2 line-clamp-2 text-xs text-ink-muted">{inq.message}</p>
                <p className="mt-2 text-[11px] text-ink-muted">
                  {inq.message_count} messages · {formatRelativeTime(inq.last_message_at ?? inq.created_at)}
                </p>
              </button>
            ))}
          </div>

          <div className="flex min-h-[420px] flex-col rounded-2xl border border-stone-border bg-sand shadow-soft lg:col-span-7">
            {detailLoading || !detail ? (
              <div className="flex flex-1 items-center justify-center p-8 text-sm text-ink-muted">
                Loading conversation...
              </div>
            ) : (
              <>
                <div className="border-b border-stone-border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/properties/${detail.property.id}`}
                      className="font-display text-2xl font-semibold text-ink hover:text-gold"
                    >
                      {detail.property.title}
                    </Link>
                    <Badge variant={detail.inquiry.status === 'OPEN' ? 'success' : 'neutral'}>
                      {detail.inquiry.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {detail.seller.name} ({detail.seller.email})
                  </p>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="rounded-xl bg-cream p-3 text-xs text-ink">
                    <p className="mb-1 font-semibold text-gold">Initial Inquiry</p>
                    <p>{detail.inquiry.message}</p>
                  </div>
                  {detail.messages.map((msg) => {
                    const isMine = msg.sender_id === user?.id;
                    return (
                      <div key={msg.id} className={isMine ? 'flex justify-end' : 'flex justify-start'}>
                        <div
                          className={
                            isMine
                              ? 'max-w-[80%] rounded-2xl rounded-br-sm bg-earth-deep px-3.5 py-2.5 text-xs text-ivory dark:bg-gold dark:text-earth-deep'
                              : 'max-w-[80%] rounded-2xl rounded-bl-sm bg-cream px-3.5 py-2.5 text-xs text-ink'
                          }
                        >
                          <p>{msg.body}</p>
                          <p className="mt-1 text-[10px] opacity-65">
                            {formatRelativeTime(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (replyText.trim()) sendMessageMutation.mutate();
                  }}
                  className="flex items-center gap-2 border-t border-stone-border p-3"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply (real-time Socket.IO chat arrives in Phase 3)..."
                    className="h-10 flex-1 rounded-full border border-stone-border bg-ivory px-4 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="gold"
                    isLoading={sendMessageMutation.isPending}
                    disabled={!replyText.trim()}
                  >
                    <Send className="h-3.5 w-3.5" /> Send
                  </Button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
