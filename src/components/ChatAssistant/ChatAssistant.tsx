"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BotMessageSquare, X, Minus, Send } from "lucide-react";
// Tanpa react-markdown agar build stabil di Next 16 + Turbopack


type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

function makeId() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function useSessionMessagesStorage() {
  const key = "chatassistant_messages_v1";
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw) as ChatMessage[];
      if (Array.isArray(parsed)) setMessages(parsed);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

  return { messages, setMessages };
}

export default function ChatAssistant() {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const { messages, setMessages } = useSessionMessagesStorage();
  const listRef = useRef<HTMLDivElement | null>(null);

  const promptHint = useMemo(() => {
    // Keep UI minimal and non-hardcoded question/answer.
    return "Tanyakan apa saja. Saya bisa bantu juga untuk coding.";
  }, []);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, open, isStreaming]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (isStreaming) return;

    setInput("");

    const userMsg: ChatMessage = {
      id: makeId(),
      role: "user",
      content: trimmed,
    };

    const assistantMsgId = makeId();
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error("AI Sedang Banyak Permintaan, Coba Lagi Nanti");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulated } : m))
        );
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Terjadi kesalahan";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content:
                  (m.content || "") +
                  (m.content ? "\n\n" : "") +
                  ` ${message}`,
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(input);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[60]">
      <AnimatePresence>
        {!open && (
          <motion.button
            key="fab"
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              setOpen(true);
              setMinimized(false);
            }}
            className="flex items-center gap-2 rounded-full bg-accent/15 border border-accent/30 px-4 py-3 shadow-soft text-text"
            aria-label="Buka chat AI"
          >
            <BotMessageSquare className="w-5 h-5 text-accent" />
            <span className="text-sm font-semibold hidden sm:inline">Chat AI</span>
          </motion.button>
        )}

        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="w-[92vw] sm:w-[420px]"
          >
            <motion.div
              className="rounded-2xl border border-white/10 bg-background shadow-soft overflow-hidden"
              initial={false}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-surface">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-accent/12 border border-accent/25 flex items-center justify-center">
                    <BotMessageSquare className="w-4 h-4 text-accent" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-text">Asisten AI</div>
                    <div className="text-xs text-textMuted truncate">Respon cepat & bantuan coding</div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setMinimized((v) => !v)}
                    className="p-2 rounded-lg hover:bg-white/5 transition-colors"
                    aria-label="Minimalkan chat"
                  >
                    <Minus className="w-4 h-4 text-textMuted" />
                  </button>
                  <button
                    onClick={() => {
                      setOpen(false);
                      setMinimized(false);
                    }}
                    className="p-2 rounded-lg hover:bg-white/5 transition-colors"
                    aria-label="Tutup chat"
                  >
                    <X className="w-4 h-4 text-textMuted" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <AnimatePresence initial={false}>
                {!minimized && (
                  <motion.div
                    key="body"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex flex-col"
                  >
                    <div ref={listRef} className="h-[340px] overflow-auto p-4 space-y-3">
                      {messages.length === 0 ? (
                        <div className="text-sm text-textMuted leading-relaxed">
                          {promptHint}
                        </div>
                      ) : (
                        messages.map((m) => (
                          <div
                            key={m.id}
                            className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
                          >
                            <div
                              className={
                                m.role === "user"
                                  ? "max-w-[80%] rounded-2xl bg-accent/15 border border-accent/25 px-3 py-2"
                                  : "max-w-[80%] rounded-2xl bg-surface border border-white/10 px-3 py-2"
                              }
                            >
                              <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                                {m.content}
                              </div>

                            </div>
                          </div>
                        ))
                      )}

                      {isStreaming && (
                        <div className="flex justify-start">
                          <div className="rounded-2xl bg-surface border border-white/10 px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                              <span className="text-sm text-textMuted">Sedang mengetik...</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Composer */}
                    <form onSubmit={onSubmit} className="p-3 border-t border-white/10 bg-background">
                      <div className="flex items-end gap-2">
                        <label className="flex-1">
                          <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={onKeyDown}
                            rows={1}
                            placeholder="Ketik pesan..."
                            className="w-full resize-none rounded-xl border border-white/10 bg-surface px-3 py-2 text-sm text-text placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-accent/30"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={isStreaming || input.trim().length === 0}
                          className="p-2.5 rounded-xl bg-accent text-background disabled:opacity-60 disabled:cursor-not-allowed shadow-soft hover:opacity-95 transition"
                          aria-label="Kirim"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="mt-2 text-[11px] text-textMuted">
                        Enter untuk kirim • Shift+Enter untuk baris baru
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

