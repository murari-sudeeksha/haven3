import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, MessageSquareText, Send, Sparkles, X } from 'lucide-react';
import { getApiErrorMessage } from '@/api/client';
import { searchApi } from '@/api/services';
import { formatINR } from '@/lib/utils';
import type { PublicPropertySummary } from '@/types';

interface ChatEntry {
  role: 'user' | 'assistant';
  content: string;
  properties?: PublicPropertySummary[];
}

const SUGGESTED_QUESTIONS = [
  '3 BHK flat in Hyderabad under 80 lakhs',
  'Luxury villa in Bengaluru with pool',
  'How does Haven work for buyers?'
];

export function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: 'assistant',
      content:
        'Namaste! I am Haven Assistant. Ask me about Indian properties (e.g., "3 BHK in Hyderabad under 80 lakhs") or how Haven works.'
    }
  ]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    const historyPayload = messages
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setSending(true);

    try {
      const result = await searchApi.assistantChat(trimmed, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: result.reply,
          properties: result.suggestedProperties
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: getApiErrorMessage(err, 'Unable to reach Haven Assistant right now.')
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendPrompt(input);
  };

  return (
    <div className="fixed bottom-6 right-6 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="mb-3 flex h-[480px] w-[350px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-elevated"
          >
            <div className="flex items-center justify-between bg-earth-deep px-4 py-3 text-ivory">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/25 text-gold-dark">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold leading-tight">Haven Assistant</p>
                  <p className="text-[11px] text-ivory/70">AI Property Advisor</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded-full p-1 text-ivory/75 hover:bg-white/10 hover:text-ivory"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                >
                  <div
                    className={
                      msg.role === 'user'
                        ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-earth-deep px-3.5 py-2.5 text-xs leading-relaxed text-ivory dark:bg-gold dark:text-earth-deep'
                        : 'max-w-[90%] space-y-2 rounded-2xl rounded-bl-sm bg-cream px-3.5 py-2.5 text-xs leading-relaxed text-ink'
                    }
                  >
                    <p className="whitespace-pre-line">{msg.content}</p>
                    {msg.properties && msg.properties.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {msg.properties.slice(0, 3).map((p) => (
                          <Link
                            key={p.id}
                            to={`/properties/${p.id}`}
                            onClick={() => setOpen(false)}
                            className="block rounded-xl border border-stone-border bg-sand px-2.5 py-2 transition hover:border-gold"
                          >
                            <p className="line-clamp-1 font-semibold text-ink">{p.title}</p>
                            <p className="text-[11px] text-ink-muted">
                              {p.city ?? 'India'} · {formatINR(p.price, true)}
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" /> Thinking...
                </div>
              )}
              {messages.length === 1 && !sending && (
                <div className="space-y-1.5 pt-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Suggested questions
                  </p>
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendPrompt(q)}
                      className="block w-full rounded-xl border border-stone-border bg-ivory px-3 py-2 text-left text-[11px] font-medium text-ink transition hover:border-gold hover:text-gold"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-stone-border p-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about homes, cities, budgets..."
                className="h-10 flex-1 rounded-full border border-stone-border bg-ivory px-4 text-xs text-ink placeholder:text-ink-muted/60 focus:border-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-white transition hover:bg-gold-hover disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full bg-earth-deep px-5 py-3 text-sm font-medium text-ivory shadow-elevated transition hover:bg-gold dark:bg-gold dark:text-earth-deep dark:hover:bg-gold-dark"
      >
        {open ? <X className="h-4 w-4" /> : <MessageSquareText className="h-4 w-4" />}
        <span>{open ? 'Close' : 'Ask Haven AI'}</span>
      </button>
    </div>
  );
}
