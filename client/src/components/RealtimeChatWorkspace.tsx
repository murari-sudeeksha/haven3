import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Socket } from 'socket.io-client';
import {
  CheckCircle2,
  MessageSquare,
  Send,
  Wifi,
  WifiOff
} from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { sellerApi } from '@/api/seller.api';
import { inquiriesApi } from '@/api/services';
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { createAuthenticatedSocket } from '@/lib/socket';
import { formatINR, formatRelativeTime } from '@/lib/utils';
import type { ChatMessage, InquiryStatus } from '@/types';

type ConnectionState = 'connecting' | 'connected' | 'offline';

export function RealtimeChatWorkspace({ role }: { role: 'BUYER' | 'SELLER' }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<'ALL' | InquiryStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const activeInquiryRef = useRef<string | null>(null);

  const inquiriesQuery = useQuery({
    queryKey: ['chat-inquiries', role, statusFilter],
    queryFn: () =>
      role === 'SELLER'
        ? sellerApi.listInquiries({
            status: statusFilter === 'ALL' ? undefined : statusFilter,
            page: 1,
            limit: 50
          })
        : inquiriesApi.listBuyer({
            status: statusFilter === 'ALL' ? undefined : statusFilter,
            page: 1,
            limit: 50
          })
  });

  const activeInquiryId = selectedId ?? inquiriesQuery.data?.items[0]?.id ?? null;
  activeInquiryRef.current = activeInquiryId;

  const detailQuery = useQuery({
    queryKey: ['inquiries', 'detail', activeInquiryId],
    queryFn: () => inquiriesApi.getDetail(activeInquiryId!),
    enabled: Boolean(activeInquiryId)
  });

  // Sync loaded REST history into local live message list
  useEffect(() => {
    if (detailQuery.data?.messages) {
      setMessages(detailQuery.data.messages);
    } else if (!activeInquiryId) {
      setMessages([]);
    }
  }, [detailQuery.data, activeInquiryId]);

  // Auto-scroll when messages arrive
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingUser]);

  // Manage Socket.IO lifecycle
  useEffect(() => {
    const socket = createAuthenticatedSocket();
    if (!socket) {
      setConnState('offline');
      return;
    }

    socketRef.current = socket;
    setConnState('connecting');

    const handleConnect = () => {
      setConnState('connected');
      if (activeInquiryRef.current) {
        socket.emit('inquiry:join', { inquiryId: activeInquiryRef.current });
      }
    };

    const handleDisconnect = () => setConnState('offline');
    const handleConnectError = () => setConnState('offline');

    const handleNewMessage = (incoming: ChatMessage) => {
      if (incoming.inquiry_id === activeInquiryRef.current) {
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
        );
      }
      queryClient.invalidateQueries({ queryKey: ['chat-inquiries', role] });
      if (incoming.sender_id !== user?.id) {
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      }
    };

    const handleTypingStart = (payload: { inquiryId: string; userId: string; name: string }) => {
      if (payload.inquiryId === activeInquiryRef.current && payload.userId !== user?.id) {
        setTypingUser(payload.name || 'Participant');
      }
    };

    const handleTypingStop = (payload: { inquiryId: string; userId: string }) => {
      if (payload.inquiryId === activeInquiryRef.current && payload.userId !== user?.id) {
        setTypingUser(null);
      }
    };

    const handleEventError = (err: { message?: string }) => {
      if (err?.message) {
        toast.error(err.message);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('message:new', handleNewMessage);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('error:event', handleEventError);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('message:new', handleNewMessage);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('error:event', handleEventError);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [queryClient, role, user?.id]);

  // Join / leave rooms on conversation switch
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected || !activeInquiryId) return;

    setTypingUser(null);
    socket.emit('inquiry:join', { inquiryId: activeInquiryId });

    return () => {
      socket.emit('inquiry:leave', { inquiryId: activeInquiryId });
    };
  }, [activeInquiryId]);

  const resolveMutation = useMutation({
    mutationFn: (id: string) => sellerApi.resolveInquiry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-inquiries'] });
      queryClient.invalidateQueries({ queryKey: ['inquiries', 'detail', activeInquiryId] });
      toast.success('Inquiry marked as RESOLVED');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const emitTyping = (value: string) => {
    setDraft(value);
    const socket = socketRef.current;
    if (!socket || !socket.connected || !activeInquiryId) return;

    socket.emit('typing:start', { inquiryId: activeInquiryId });
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      socket.emit('typing:stop', { inquiryId: activeInquiryId });
    }, 1500);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !activeInquiryId || sending) return;

    setSending(true);
    const socket = socketRef.current;

    if (socket && socket.connected) {
      socket.emit('typing:stop', { inquiryId: activeInquiryId });
      socket.emit(
        'message:send',
        { inquiryId: activeInquiryId, body },
        (ack?: { ok?: boolean; message?: ChatMessage | string }) => {
          setSending(false);
          if (ack?.ok && ack.message && typeof ack.message !== 'string') {
            const saved = ack.message;
            setMessages((prev) =>
              prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]
            );
            setDraft('');
            queryClient.invalidateQueries({ queryKey: ['chat-inquiries', role] });
          } else {
            const errMsg = typeof ack?.message === 'string' ? ack.message : 'Unable to send message';
            toast.error(errMsg);
          }
        }
      );
      return;
    }

    // Automatic REST fallback if WebSocket is offline
    try {
      const saved = await inquiriesApi.sendMessage(activeInquiryId, body);
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      setDraft('');
      queryClient.invalidateQueries({ queryKey: ['chat-inquiries', role] });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            Real-Time Chat
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Messages</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={connState === 'connected' ? 'success' : connState === 'connecting' ? 'warning' : 'neutral'}>
            {connState === 'connected' ? (
              <><Wifi className="h-3 w-3" /> Live</>
            ) : connState === 'connecting' ? (
              'Connecting…'
            ) : (
              <><WifiOff className="h-3 w-3" /> Offline (REST fallback)</>
            )}
          </Badge>

          <div className="flex gap-1 rounded-full border border-stone-border bg-sand p-1">
            {(['ALL', 'OPEN', 'RESOLVED'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatusFilter(s);
                  setSelectedId(null);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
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
      </div>

      {inquiriesQuery.isLoading ? (
        <Skeleton className="h-[520px] w-full" />
      ) : inquiriesQuery.isError ? (
        <ErrorState onRetry={() => inquiriesQuery.refetch()} />
      ) : (inquiriesQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title="No conversations yet"
          description={
            role === 'BUYER'
              ? 'Send an inquiry on any published property to start a real-time chat with the seller.'
              : 'When buyers inquire about your listings, live chat rooms will appear here.'
          }
          action={
            role === 'BUYER' ? (
              <Link to="/properties"><Button variant="gold">Explore Properties</Button></Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid h-[580px] gap-5 lg:grid-cols-12">
          {/* Conversation List */}
          <div className="flex flex-col space-y-2 overflow-y-auto pr-1 lg:col-span-4">
            {inquiriesQuery.data!.items.map((inq) => {
              const peerName = role === 'BUYER' ? inq.seller_name : inq.buyer_name;
              const isSelected = activeInquiryId === inq.id;
              return (
                <button
                  key={inq.id}
                  type="button"
                  onClick={() => setSelectedId(inq.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-gold bg-gold-soft/45 dark:bg-gold/15'
                      : 'border-stone-border bg-sand hover:border-gold/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{peerName}</p>
                    <Badge variant={inq.status === 'OPEN' ? 'success' : 'neutral'}>{inq.status}</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-gold">{inq.property_title}</p>
                  <p className="mt-1.5 line-clamp-1 text-xs text-ink-muted">{inq.message}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-ink-muted">
                    <span>{formatINR(inq.property_price, true)}</span>
                    <span>{formatRelativeTime(inq.last_message_at ?? inq.created_at)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chat Thread */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft lg:col-span-8">
            {!detailQuery.data ? (
              <div className="flex flex-1 items-center justify-center p-6 text-sm text-ink-muted">
                Select a conversation to begin chatting.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-border px-5 py-3.5">
                  <div className="min-w-0">
                    <Link
                      to={`/properties/${detailQuery.data.property.id}`}
                      className="truncate font-display text-2xl font-semibold text-ink hover:text-gold"
                    >
                      {detailQuery.data.property.title}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {role === 'BUYER'
                        ? `Seller: ${detailQuery.data.seller.name}`
                        : `Buyer: ${detailQuery.data.buyer.name}`}
                    </p>
                  </div>

                  {role === 'SELLER' && detailQuery.data.inquiry.status === 'OPEN' && (
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={resolveMutation.isPending}
                      onClick={() => resolveMutation.mutate(detailQuery.data.inquiry.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Mark Resolved
                    </Button>
                  )}
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-5">
                  <div className="rounded-xl bg-cream/80 p-3.5 text-xs text-ink">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gold">
                      Initial Inquiry · {formatRelativeTime(detailQuery.data.inquiry.created_at)}
                    </p>
                    <p className="leading-relaxed">{detailQuery.data.inquiry.message}</p>
                  </div>

                  {messages.map((msg) => {
                    const isMine = msg.sender_id === user?.id;
                    return (
                      <div key={msg.id} className={isMine ? 'flex justify-end' : 'flex justify-start'}>
                        <div
                          className={
                            isMine
                              ? 'max-w-[78%] rounded-2xl rounded-br-sm bg-earth-deep px-4 py-2.5 text-xs leading-relaxed text-ivory dark:bg-gold dark:text-earth-deep'
                              : 'max-w-[78%] rounded-2xl rounded-bl-sm bg-cream px-4 py-2.5 text-xs leading-relaxed text-ink'
                          }
                        >
                          <p className="whitespace-pre-wrap">{msg.body}</p>
                          <p className="mt-1 text-[10px] opacity-65">
                            {formatRelativeTime(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {typingUser && (
                    <p className="text-xs italic text-ink-muted">{typingUser} is typing…</p>
                  )}
                  <div ref={scrollEndRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2.5 border-t border-stone-border p-3.5"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => emitTyping(e.target.value)}
                    placeholder="Type a message…"
                    className="h-11 flex-1 rounded-full border border-stone-border bg-ivory px-4 text-sm text-ink placeholder:text-ink-muted/60 focus:border-gold focus:outline-none"
                  />
                  <Button
                    type="submit"
                    variant="gold"
                    isLoading={sending}
                    disabled={!draft.trim()}
                  >
                    <Send className="h-4 w-4" /> Send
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
