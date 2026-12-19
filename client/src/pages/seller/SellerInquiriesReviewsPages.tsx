import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageSquare, Send, Star } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { sellerApi } from '@/api/seller.api';
import { inquiriesApi } from '@/api/services';
import { RealtimeChatWorkspace } from '@/components/RealtimeChatWorkspace';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { formatRelativeTime } from '@/lib/utils';
import type { InquiryStatus } from '@/types';

export function SellerInquiriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | InquiryStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller', 'inquiries', statusFilter],
    queryFn: () =>
      sellerApi.listInquiries({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page: 1,
        limit: 50
      })
  });

  const activeInquiryId = selectedId ?? data?.items[0]?.id ?? null;

  const { data: detail } = useQuery({
    queryKey: ['inquiries', 'detail', activeInquiryId],
    queryFn: () => inquiriesApi.getDetail(activeInquiryId!),
    enabled: Boolean(activeInquiryId)
  });

  const sendMutation = useMutation({
    mutationFn: () => inquiriesApi.sendMessage(activeInquiryId!, replyText.trim()),
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['inquiries', 'detail', activeInquiryId] });
      queryClient.invalidateQueries({ queryKey: ['seller', 'inquiries'] });
      toast.success('Reply sent to buyer');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const resolveMutation = useMutation({
    mutationFn: (id: string) => sellerApi.resolveInquiry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller', 'inquiries'] });
      queryClient.invalidateQueries({ queryKey: ['inquiries', 'detail', activeInquiryId] });
      toast.success('Inquiry marked as RESOLVED');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Buyer Leads</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Inquiries</h1>
        </div>
        <div className="flex gap-1 rounded-full border border-stone-border bg-sand p-1">
          {(['ALL', 'OPEN', 'RESOLVED'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(s);
                setSelectedId(null);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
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
          description="Buyer inquiries on your published listings will appear here."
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
                  <p className="text-sm font-semibold text-ink">{inq.buyer_name}</p>
                  <Badge variant={inq.status === 'OPEN' ? 'success' : 'neutral'}>{inq.status}</Badge>
                </div>
                <p className="mt-0.5 truncate text-xs font-medium text-gold">{inq.property_title}</p>
                <p className="mt-1.5 line-clamp-2 text-xs text-ink-muted">{inq.message}</p>
              </button>
            ))}
          </div>

          <div className="flex min-h-[420px] flex-col rounded-2xl border border-stone-border bg-sand shadow-soft lg:col-span-7">
            {!detail ? (
              <div className="flex flex-1 items-center justify-center p-6 text-sm text-ink-muted">
                Select an inquiry to respond.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-border p-4">
                  <div>
                    <p className="font-display text-2xl font-semibold text-ink">{detail.property.title}</p>
                    <p className="text-xs text-ink-muted">{detail.buyer.name} · {detail.buyer.email}</p>
                  </div>
                  {detail.inquiry.status === 'OPEN' && (
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={resolveMutation.isPending}
                      onClick={() => resolveMutation.mutate(detail.inquiry.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Mark Resolved
                    </Button>
                  )}
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="rounded-xl bg-cream p-3 text-xs text-ink">
                    <p className="mb-1 font-semibold text-gold">Buyer Inquiry</p>
                    <p>{detail.inquiry.message}</p>
                  </div>
                  {detail.messages.map((m) => {
                    const isMine = m.sender_id === user?.id;
                    return (
                      <div key={m.id} className={isMine ? 'flex justify-end' : 'flex justify-start'}>
                        <div
                          className={
                            isMine
                              ? 'max-w-[80%] rounded-2xl bg-earth-deep px-3.5 py-2.5 text-xs text-ivory dark:bg-gold dark:text-earth-deep'
                              : 'max-w-[80%] rounded-2xl bg-cream px-3.5 py-2.5 text-xs text-ink'
                          }
                        >
                          <p>{m.body}</p>
                          <p className="mt-1 text-[10px] opacity-65">{formatRelativeTime(m.created_at)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (replyText.trim()) sendMutation.mutate();
                  }}
                  className="flex items-center gap-2 border-t border-stone-border p-3"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to buyer..."
                    className="h-10 flex-1 rounded-full border border-stone-border bg-ivory px-4 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                  <Button type="submit" size="sm" variant="gold" disabled={!replyText.trim()} isLoading={sendMutation.isPending}>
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

export function SellerReviewsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller', 'reviews'],
    queryFn: () => sellerApi.listReviews({ page: 1, limit: 50 })
  });

  if (isLoading) return <Skeleton className="h-60 w-full" />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Reputation</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Reviews & Ratings</h1>
      </div>

      {(data?.propertyRatings.length ?? 0) > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data!.propertyRatings.map((pr) => (
            <div key={pr.property_id} className="rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
              <p className="line-clamp-1 font-semibold text-ink">{pr.property_title}</p>
              <div className="mt-2 flex items-center gap-2">
                <Star className="h-4 w-4 fill-gold text-gold" />
                <span className="font-display text-2xl font-bold text-ink">{pr.average_rating.toFixed(1)}</span>
                <span className="text-xs text-ink-muted">({pr.review_count} visible)</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {(data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title="No buyer reviews yet"
          description="Visible reviews submitted on your properties will appear here."
        />
      ) : (
        <div className="space-y-3">
          {data!.items.map((rev) => (
            <div key={rev.id} className="rounded-2xl border border-stone-border bg-sand p-5 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{rev.reviewer_name}</p>
                  <p className="text-xs text-gold">{rev.property_title}</p>
                </div>
                <div className="flex items-center gap-0.5 text-gold">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
              </div>
              {rev.comment && <p className="mt-3 text-sm text-ink-muted">{rev.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SellerMessagesPlaceholderPage() {
  return <RealtimeChatWorkspace role="SELLER" />;
}
