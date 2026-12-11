"use client";

import { FormEvent, Fragment, KeyboardEvent, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, PanInfo, useDragControls, useReducedMotion } from "framer-motion";
import { ArrowUp, Check, Copy, MessageCircle, RotateCcw, Sparkles, X } from "lucide-react";
import { answerDashboardQuestion } from "@/app/actions/chat.actions";
import { cn } from "@/lib/utils/cn";

interface ChatMessage {
  id: number;
  role: "assistant" | "user";
  content: string;
  time: Date;
  isError?: boolean;
}

const GREETING =
  "Hey there 👋 I'm your SpendWise assistant.\n\nAsk me about your spending, income or balance, and I'll work it out from your data.";

const suggestions = [
  "Total expenses this month",
  "How much did I spend today?",
  "What is my balance?",
  "My biggest expense category",
];

const newGreeting = (): ChatMessage => ({ id: 0, role: "assistant", content: GREETING, time: new Date() });

// The conversation survives navigating away from the dashboard (per browser session).
const STORAGE_KEY = "spendwise-chat";

function loadMessages(): ChatMessage[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null") as
      | (Omit<ChatMessage, "time"> & { time: string })[]
      | null;
    if (Array.isArray(saved) && saved.length) {
      return saved.map((message) => ({ ...message, time: new Date(message.time) }));
    }
  } catch {
    /* corrupt or unavailable storage: start fresh */
  }
  return [newGreeting()];
}

/** **bold** and `- ` / `• ` bullet lists: enough for the assistant's replies, with no HTML injection. */
function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={index} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    )
  );
}

function MessageText({ content }: { content: string }) {
  return (
    <div className="space-y-1.5">
      {content.split("\n").map((line, index) => {
        const bullet = line.match(/^\s*[-•*]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span aria-hidden className="mt-[0.55em] h-1 w-1 shrink-0 rounded-full bg-current opacity-60" />
              <span>{renderInline(bullet[1])}</span>
            </div>
          );
        }
        return line.trim() ? <p key={index}>{renderInline(line)}</p> : <div key={index} className="h-1" />;
      })}
    </div>
  );
}

function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2" role="status" aria-label="SpendWise AI is typing">
      <Avatar />
      <div className="lg-btn-glass flex items-center gap-1 rounded-[20px] rounded-bl-md px-4 py-3.5">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-secondary)]"
            style={{ animationDelay: `${dot * 140}ms`, animationDuration: "1s" }}
          />
        ))}
      </div>
    </div>
  );
}

function Avatar() {
  return (
    <span
      aria-hidden
      className="lg-btn-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
    >
      <Sparkles className="h-3.5 w-3.5" />
    </span>
  );
}

/** True below the md breakpoint, where the chat is a bottom sheet instead of a floating card. */
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isMobile;
}

/**
 * The visible height and how much of the screen the on-screen keyboard covers, so the
 * sheet can sit on top of the keyboard instead of behind it.
 */
function useVisualViewport(active: boolean) {
  const [state, setState] = useState({ height: 0, keyboard: 0 });
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const update = () => {
      const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      // Ignore the few pixels browser chrome can shift by; only a keyboard counts.
      setState({ height: viewport.height, keyboard: keyboard > 80 ? keyboard : 0 });
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [active]);
  return state;
}

export function DashboardChat() {
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  // Rendered client-only (ssr: false), so sessionStorage is available here.
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastQuestion = useRef("");
  const isMobile = useIsMobile();
  // Phones: the sheet opens at about two thirds of the screen; drag it up for full height.
  const [expanded, setExpanded] = useState(false);
  const dragControls = useDragControls();
  const viewport = useVisualViewport(open && isMobile);

  // On phones the floating button would sit on top of the amounts column, so
  // the chat opens from a button in the app header (see DashboardShell).
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setMounted(true);
    setHeaderSlot(document.getElementById("mobile-header-actions"));
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      /* storage full or blocked */
    }
  }, [messages]);

  // Keep the newest message in view
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
  }, [messages, isPending, open, reduceMotion]);

  // Each time the sheet opens it starts compact, and the page behind it stays put.
  useEffect(() => {
    if (!open) {
      setExpanded(false);
      return;
    }
    if (!isMobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open, isMobile]);

  // Focus the box on open (not on phones, where the keyboard would cover half the
  // sheet before the person has read anything); Escape closes
  useEffect(() => {
    if (!open) return;
    const timer = isMobile ? undefined : window.setTimeout(() => inputRef.current?.focus(), 200);
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, isMobile]);

  // Grow the box with its text, up to a few lines
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [input, open]);

  const submitQuestion = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || isPending) return;
    lastQuestion.current = trimmed;

    setInput("");
    setMessages((current) => [...current, { id: Date.now(), role: "user", content: trimmed, time: new Date() }]);

    startTransition(async () => {
      let result;
      try {
        result = await answerDashboardQuestion(trimmed);
      } catch {
        result = {
          data: null,
          error: "The assistant could not process that question. Please try again.",
        };
      }
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: result.data || result.error || "I couldn't answer that right now.",
          time: new Date(),
          isError: !result.data,
        },
      ]);
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuestion(input);
  };

  // Enter sends, Shift+Enter adds a new line
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitQuestion(input);
    }
  };

  const copyMessage = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId((id) => (id === message.id ? null : id)), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const clearChat = () => {
    setMessages([newGreeting()]);
    setInput("");
    if (!isMobile) inputRef.current?.focus();
  };

  // Drag the handle: up for full height, down to shrink, a firm swipe down to close.
  const handleDragEnd = (_event: unknown, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.y > 90 || velocity.y > 500) {
      if (expanded && velocity.y < 900 && offset.y < 260) setExpanded(false);
      else setOpen(false);
    } else if (offset.y < -40 || velocity.y < -400) {
      setExpanded(true);
    }
  };

  if (!mounted) return null;

  const onlyGreeting = messages.length === 1;
  const lastMessage = messages[messages.length - 1];
  const canRetry = !isPending && lastMessage?.isError && lastQuestion.current;

  // Phone sheet geometry. With the keyboard up there is little room, so take all of it.
  const keyboardOpen = isMobile && viewport.keyboard > 0;
  const fullHeight = viewport.height
    ? `calc(${viewport.height}px - max(env(safe-area-inset-top), 12px) - 8px)`
    : "calc(100dvh - max(env(safe-area-inset-top), 12px) - 8px)";
  const mobileStyle = isMobile
    ? {
        bottom: viewport.keyboard,
        height: expanded || keyboardOpen ? fullHeight : `min(68dvh, ${fullHeight})`,
      }
    : undefined;

  const headerButton = headerSlot
    ? createPortal(
        <button
          type="button"
          aria-label={open ? "Close SpendWise assistant" : "Open SpendWise assistant"}
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="mobile-notification-button text-[var(--apple-blue)]"
        >
          <Sparkles className="h-5 w-5" />
        </button>,
        headerSlot
      )
    : null;

  return (
    <>
    {headerButton}
    {createPortal(
    <div className="fixed bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+16px)] right-4 z-[60] md:bottom-8 md:right-8">
      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            aria-hidden
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px] md:hidden"
          />
        )}
        {open && (
          <motion.section
            key="panel"
            aria-label="SpendWise AI"
            role="dialog"
            aria-modal={isMobile || undefined}
            initial={
              reduceMotion ? { opacity: 0 } : isMobile ? { y: "100%" } : { opacity: 0, y: 24, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : isMobile ? { y: "100%" } : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: "spring", damping: 32, stiffness: 360 }}
            drag={isMobile ? "y" : false}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.7 }}
            onDragEnd={handleDragEnd}
            style={{ transformOrigin: "bottom right", ...mobileStyle }}
            className={cn(
              "dialog flex flex-col overflow-hidden !p-0",
              // Phones: a bottom sheet over the lower part of the screen, resized by dragging its handle.
              "fixed inset-x-0 z-[61] !rounded-b-none !rounded-t-[28px] transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
              // Desktop: the floating card above the launcher.
              "md:static md:mb-3 md:h-[min(640px,calc(100vh-120px))] md:w-[430px] md:!rounded-[28px] md:transition-none"
            )}
          >
            {/* Drag handle (phones): tap to toggle full height, drag to resize or close */}
            <div
              className="flex shrink-0 touch-none justify-center pt-2 md:hidden"
              onPointerDown={(event) => dragControls.start(event)}
            >
              <button
                type="button"
                aria-label={expanded ? "Shrink assistant" : "Expand assistant to full height"}
                onClick={() => setExpanded((current) => !current)}
                className="flex h-5 w-16 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)]"
              >
                <span aria-hidden className="h-[5px] w-10 rounded-full bg-[var(--text-tertiary)] opacity-50" />
              </button>
            </div>

            {/* Header */}
            <header
              className="flex shrink-0 touch-none items-center justify-between gap-3 border-b border-[var(--separator)] px-4 pb-3 pt-1 md:touch-auto md:px-5 md:py-4"
              onPointerDown={(event) => {
                if (isMobile) dragControls.start(event);
              }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="lg-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white md:h-10 md:w-10">
                  <Sparkles className="h-[18px] w-[18px] md:h-5 md:w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold tracking-[-0.2px]">SpendWise AI</h2>
                  <p className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                    <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--apple-green)]" />
                    {isPending ? "Checking your data…" : "Your numbers, on demand"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {!onlyGreeting && (
                  <button
                    type="button"
                    aria-label="Start a new chat"
                    title="New chat"
                    onClick={clearChat}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[rgba(120,120,128,0.14)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)]"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close assistant"
                  onClick={() => setOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[rgba(120,120,128,0.14)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>

            {/* Messages */}
            <div
              ref={scrollRef}
              role="log"
              aria-live="polite"
              aria-label="Conversation"
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 md:py-5"
            >
              {messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <motion.div
                    key={message.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                    className={cn("group flex items-start gap-2", isUser && "justify-end")}
                  >
                    {!isUser && <Avatar />}
                    <div className={cn("flex max-w-[82%] flex-col", isUser ? "items-end" : "items-start")}>
                      <div
                        className={cn(
                          "break-words px-4 py-2.5 text-[14px] leading-relaxed",
                          isUser
                            ? "lg-btn-primary rounded-[20px] rounded-br-md text-white"
                            : message.isError
                              ? "rounded-[20px] rounded-bl-md border border-[rgba(255,59,48,0.3)] bg-[rgba(255,59,48,0.1)] text-[var(--text-primary)]"
                              : "lg-btn-glass rounded-[20px] rounded-bl-md text-[var(--text-primary)]"
                        )}
                      >
                        <MessageText content={message.content} />
                      </div>
                      <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-[var(--text-tertiary)]">
                        <time dateTime={message.time.toISOString()}>{formatTime(message.time)}</time>
                        {!isUser && message.id !== 0 && !message.isError && (
                          <button
                            type="button"
                            onClick={() => copyMessage(message)}
                            aria-label="Copy reply"
                            className="-my-2 inline-flex min-h-[32px] items-center gap-1 rounded-md px-1 opacity-0 transition-opacity hover:text-[var(--text-primary)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                          >
                            {copiedId === message.id ? (
                              <>
                                <Check className="h-3 w-3" /> Copied
                              </>
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {isPending && <TypingIndicator />}

              {canRetry && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => submitQuestion(lastQuestion.current)}
                    className="lg-btn-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-[var(--apple-blue)] transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)]"
                  >
                    <RotateCcw className="h-3 w-3" /> Try again
                  </button>
                </div>
              )}
            </div>

            {/* Composer */}
            <div
              className={cn(
                "shrink-0 border-t border-[var(--separator)] px-4 pt-3 md:pb-4",
                keyboardOpen ? "pb-2" : "pb-[max(12px,env(safe-area-inset-bottom))]"
              )}
            >
              {!input && !isPending && (
                <div
                  className={cn(
                    "mb-3 flex gap-2",
                    // One swipeable row on phones (and once the chat has started) to leave room for replies.
                    onlyGreeting && !isMobile
                      ? "flex-wrap"
                      : "-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  )}
                  aria-label="Suggested questions"
                >
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={isPending}
                      onClick={() => submitQuestion(suggestion)}
                      className="lg-btn-glass shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[12.5px] font-medium text-[var(--text-primary)] transition-all hover:text-[var(--apple-blue)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={handleSubmit} className="lg-field flex items-end gap-2 rounded-[22px] py-1.5 pl-4 pr-1.5 focus-within:border-[var(--apple-blue)] focus-within:ring-4 focus-within:ring-[rgba(0,122,255,0.15)]">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  maxLength={500}
                  placeholder="Ask about your finances…"
                  aria-label="Ask about your finances"
                  className="max-h-28 min-h-[36px] min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-0 py-2 shadow-none focus:shadow-none text-[16px] leading-snug md:text-[14px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
                />
                <button
                  type="submit"
                  aria-label="Send question"
                  disabled={!input.trim() || isPending}
                  className="lg-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-all hover:brightness-110 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.5} />
                </button>
              </form>
              <p className="mt-2 hidden text-center text-[11px] text-[var(--text-tertiary)] md:block">
                Answers come from your SpendWise data. Enter to send, Shift+Enter for a new line.
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        aria-label={open ? "Close SpendWise assistant" : "Open SpendWise assistant"}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "lg-btn-primary relative ml-auto h-12 w-12 items-center justify-center rounded-full text-white transition-all hover:scale-105 active:scale-95 md:flex md:h-14 md:w-14",
          headerSlot ? "hidden" : "flex"
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? "close" : "open"}
            initial={reduceMotion ? false : { opacity: 0, rotate: -45, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 45, scale: 0.6 }}
            transition={{ duration: 0.18 }}
            className="flex"
          >
            {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
          </motion.span>
        </AnimatePresence>
      </button>
    </div>,
    document.body
    )}
    </>
  );
}
