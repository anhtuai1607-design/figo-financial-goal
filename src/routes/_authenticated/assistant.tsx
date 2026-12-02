import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import addBold from "@iconify-icons/solar/add-bold";
import arrowUpBold from "@iconify-icons/solar/arrow-up-bold";
import chatRoundDotsLinear from "@iconify-icons/solar/chat-round-dots-linear";
import historyLinear from "@iconify-icons/solar/history-linear";
import trashBinTrashLinear from "@iconify-icons/solar/trash-bin-trash-linear";
import { SolarIcon } from "@/components/ui/solar-icon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CopyButton, metaFor } from "@/components/finance/Common";
import { AssistantMessage } from "@/components/finance/AssistantMessage";
import { SquirrelMascot } from "@/components/mascot/SquirrelMascot";
import { askAssistant } from "@/lib/assistant.functions";
import { ASSISTANT_DRAFT_KEY } from "@/lib/app-updater";
import { buildAssistantContext } from "@/lib/assistant-context";
import { cleanAssistantText } from "@/lib/assistant-format";
import { formatDate, uid } from "@/lib/format";
import { computeAssistantMobileFrame, useMobileViewport } from "@/lib/mobile-viewport";
import { useFiGo } from "@/lib/store";
import type { ChatMsg, ChatSession } from "@/lib/types";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: metaFor(
      "Trợ lý tài chính",
      "Hỏi FiGo về thu chi, ngân sách, mục tiêu tiết kiệm hoặc kiến thức tài chính.",
    ),
  }),
  component: AssistantPage,
});

const SUGGEST = [
  "Hôm nay tôi tiêu hết bao nhiêu tiền?",
  "Tháng này tôi tiêu nhiều nhất vào đâu?",
  "Lập kế hoạch tiết kiệm 3 triệu/tháng từ chi tiêu hiện tại",
  "Chứng khoán là gì và hoạt động như thế nào?",
];

const STORAGE_KEY = "figo_assistant_sessions_v1";

function loadSessions(): ChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function getFinanceContextSnapshot() {
  const s = useFiGo.getState();
  return buildAssistantContext({
    accounts: s.accounts,
    transactions: s.transactions,
    budgets: s.budgets,
    bills: s.bills,
    goals: s.goals,
  });
}

function AssistantPage() {
  const ask = useServerFn(askAssistant);
  const sessions = useFiGo((s) => s.assistantSessions);
  const setSessions = useFiGo((s) => s.setAssistantSessions);
  const triggerMascot = useUI((s) => s.triggerMascot);
  const { keyboardOpen, visualHeight, visualOffsetTop, isCompactViewport } = useMobileViewport();
  const started = useRef(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.sessionStorage.getItem(ASSISTANT_DRAFT_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(60);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (text) window.sessionStorage.setItem(ASSISTANT_DRAFT_KEY, text);
      else window.sessionStorage.removeItem(ASSISTANT_DRAFT_KEY);
    } catch {
      /* ignore */
    }
  }, [text]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const storeState = useFiGo.getState();
    const initialSessions = storeState.assistantSessions;
    const old = loadSessions();
    let list = initialSessions;
    if (old.length > 0) {
      const ids = new Set(initialSessions.map((x) => x.id));
      list = [...initialSessions, ...old.filter((x) => !ids.has(x.id))].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      storeState.setAssistantSessions(list);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* bỏ qua */
      }
    }
    const first = list[0];
    if (first) {
      setCurrentId(first.id);
      setMsgs(first.messages);
    }
  }, []);

  useEffect(() => {
    if (busy || !currentId) return;
    const cur = sessions.find((x) => x.id === currentId);
    if (!cur) return;
    setMsgs((prev) => (cur.messages.length !== prev.length ? cur.messages : prev));
  }, [sessions, busy, currentId]);

  useEffect(() => {
    const list = messagesRef.current;
    if (!list) return;
    list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [msgs.length, busy]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const measureHeader = () => {
      const hdr = document.querySelector<HTMLElement>("[data-mobile-header]");
      if (!hdr) return;
      const h = Math.round(hdr.getBoundingClientRect().height);
      if (h > 0) setHeaderHeight(h);
    };
    measureHeader();
    window.addEventListener("resize", measureHeader);
    return () => window.removeEventListener("resize", measureHeader);
  }, []);

  useEffect(() => {
    if (!isCompactViewport || !keyboardOpen || typeof window === "undefined") return;
    const raf = window.requestAnimationFrame(() => {
      if (window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0 });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isCompactViewport, keyboardOpen, visualHeight]);

  function startNewChat() {
    setCurrentId(null);
    setMsgs([]);
    setText("");
    setHistoryOpen(false);
  }

  function selectSession(session: ChatSession) {
    setCurrentId(session.id);
    setMsgs(session.messages);
    setHistoryOpen(false);
  }

  function deleteSession(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    const updated = sessions.filter((s) => s.id !== id);
    setSessions(updated);
    toast.success("Đã xoá cuộc trò chuyện.");
    if (currentId === id) {
      const nextFirst = updated[0];
      if (nextFirst) {
        setCurrentId(nextFirst.id);
        setMsgs(nextFirst.messages);
      } else {
        startNewChat();
      }
    }
  }

  async function send(q: string) {
    if (!q.trim() || busy) return;
    const userMsg: ChatMsg = { role: "user", content: q.trim() };
    const next = [...msgs, userMsg];
    setMsgs(next);
    setText("");
    setBusy(true);

    try {
      const historyPayload = next.slice(-10).map((m, idx, arr) => {
        const isLatest = idx === arr.length - 1;
        const limit = isLatest ? 4000 : 6000;
        const textVal = m.content.length > limit ? `${m.content.slice(0, limit - 1)}…` : m.content;
        return { role: m.role, content: textVal };
      });
      const r = await ask({
        data: {
          context: getFinanceContextSnapshot(),
          messages: historyPayload,
        },
      });
      if (r.error) {
        toast.error(r.error);
        setMsgs(next.slice(0, -1));
        setText(q);
      } else {
        const assistantMsg: ChatMsg = {
          role: "assistant",
          content: r.text,
        };
        const fullMsgs: ChatMsg[] = [...next, assistantMsg];
        setMsgs(fullMsgs);
        triggerMascot({
          mood: "happy",
          message: "Phân tích từ Trợ lý AI đã sẵn sàng.",
        });

        const now = new Date().toISOString();
        let targetId = currentId;
        let updatedList: ChatSession[];

        if (!targetId) {
          targetId = uid();
          setCurrentId(targetId);
          const title = q.trim().slice(0, 38) + (q.trim().length > 38 ? "…" : "");
          const newSess: ChatSession = {
            id: targetId,
            title,
            createdAt: now,
            updatedAt: now,
            messages: fullMsgs,
          };
          updatedList = [newSess, ...sessions];
        } else {
          updatedList = sessions.map((s) =>
            s.id === targetId ? { ...s, messages: fullMsgs, updatedAt: now } : s,
          );
        }

        setSessions(updatedList);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/unauthorized|token/i.test(msg)) {
        toast.error("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
      } else {
        toast.error("Không kết nối được máy chủ Trợ lý AI, vui lòng thử lại.");
      }
      setMsgs(next.slice(0, -1));
      setText(q);
    } finally {
      setBusy(false);
    }
  }

  const activeSession = currentId ? sessions.find((s) => s.id === currentId) : null;
  const mobileKeyboardPinned = Boolean(isCompactViewport && keyboardOpen && visualHeight);
  const mobileKeyboardFrame =
    mobileKeyboardPinned && visualHeight
      ? computeAssistantMobileFrame({ visualHeight, visualOffsetTop, headerHeight })
      : null;

  return (
    <div
      style={
        mobileKeyboardFrame
          ? { top: `${mobileKeyboardFrame.top}px`, height: `${mobileKeyboardFrame.height}px` }
          : undefined
      }
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-emerald-500/20 bg-card/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_34px_-16px_rgba(5,150,105,0.16)] dark:border-emerald-400/15 dark:bg-card/90 lg:static lg:h-[calc(100dvh-5.25rem)] lg:w-full",
        mobileKeyboardFrame
          ? "fixed inset-x-2.5 z-20 sm:inset-x-4"
          : "w-full min-w-0 h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-9.4rem)]",
      )}
    >
      {/* Pinned Top Action Bar — Lịch sử & Phiên mới luôn cố định ngay đầu khung chat ở mọi thiết bị */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-emerald-500/15 bg-card/96 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10">
            <SquirrelMascot mood={busy ? "thinking" : "happy"} size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold leading-tight tracking-tight text-foreground sm:text-base">
              {activeSession?.title || "Trợ lý tài chính FiGo"}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            className="h-8 gap-1.5 rounded-xl px-2.5 text-xs"
          >
            <SolarIcon icon={historyLinear} className="size-3.5" />
            <span>Lịch sử</span>
            {sessions.length > 0 && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
                {sessions.length}
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant="luxury"
            size="sm"
            onClick={startNewChat}
            className="h-8 gap-1 rounded-xl px-2.5 text-xs"
          >
            <SolarIcon icon={addBold} className="size-3.5" />
            <span>Phiên mới</span>
          </Button>
        </div>
      </div>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader className="text-left">
            <SheetTitle>Lịch sử trò chuyện</SheetTitle>
            <SheetDescription>Các phân tích tài chính đã lưu</SheetDescription>
          </SheetHeader>
          <div className="mt-4 flex flex-col gap-2">
            <Button onClick={startNewChat} variant="outline" className="w-full justify-start gap-2">
              <SolarIcon icon={addBold} className="size-4" />
              Cuộc trò chuyện mới
            </Button>
          </div>
          <ScrollArea className="mt-4 h-[calc(100dvh-12rem)] pr-2">
            <div className="space-y-2">
              {sessions.map((s) => {
                const isActive = s.id === currentId;
                return (
                  <div
                    key={s.id}
                    onClick={() => selectSession(s)}
                    className={cn(
                      "group flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors",
                      isActive
                        ? "border-primary/30 bg-accent text-accent-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted/50",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-medium">
                        <SolarIcon
                          icon={chatRoundDotsLinear}
                          className="size-4 shrink-0 opacity-75"
                        />
                        <p className="truncate">{s.title}</p>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                        {formatDate(s.updatedAt, "HH:mm · dd/MM/yyyy")} · {s.messages.length} tin
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={(e) => deleteSession(e, s.id)}
                      className="size-8 shrink-0 text-muted-foreground opacity-70 hover:text-destructive hover:opacity-100"
                      aria-label="Xoá cuộc trò chuyện"
                    >
                      <SolarIcon icon={trashBinTrashLinear} className="size-4" />
                    </Button>
                  </div>
                );
              })}
              {sessions.length === 0 && (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  <p>Chưa có cuộc trò chuyện nào được lưu.</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Scrollable Chat Messages Area — chỉ vùng tin nhắn cuộn, thanh trên & ô nhập luôn cố định */}
      <div
        ref={messagesRef}
        className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4"
      >
        {!msgs.length && (
          <div className="ios-card relative overflow-hidden border-emerald-500/20 p-4 text-center sm:p-6">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent"
            />
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 via-teal-400/12 to-amber-400/15 shadow-[0_8px_24px_-12px_rgba(16,185,129,0.3)] sm:size-16">
              <SquirrelMascot mood="thinking" size={46} />
            </div>
            <p className="mt-3 text-base font-semibold">Trợ lý tài chính FiGo</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Phân tích chi tiêu thực tế trên sổ FiGo và giải đáp cụ thể, chi tiết đúng trọng tâm
              câu hỏi của bạn.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {SUGGEST.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="tactile luxury-sheen rounded-xl border border-emerald-500/15 bg-muted/45 px-3.5 py-2.5 text-left text-xs font-medium transition-colors hover:border-primary/45 hover:bg-accent/65 sm:text-sm"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div
            key={i}
            className={cn("min-w-0 flex", m.role === "user" ? "justify-end" : "justify-start")}
          >
            {m.role === "user" ? (
              <div className="max-w-[85%] break-words rounded-2xl rounded-br-sm border border-amber-200/35 bg-gradient-to-r from-emerald-600 via-primary to-teal-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-[0_6px_18px_-8px_rgba(5,150,105,0.45)] sm:px-4">
                {m.content}
              </div>
            ) : (
              <div className="ios-card relative min-w-0 max-w-[96%] space-y-2.5 overflow-hidden rounded-2xl rounded-bl-sm px-3.5 py-3 sm:max-w-[92%] sm:px-5 sm:py-3.5">
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-2">
                  <span className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-700 dark:text-emerald-300">
                    Phân tích từ Trợ lý FiGo
                  </span>
                  <CopyButton
                    value={cleanAssistantText(m.content)}
                    label="Đã sao chép nội dung phân tích"
                    ariaLabel="Sao chép nội dung phân tích"
                    className="shrink-0"
                  >
                    <span>Sao chép</span>
                  </CopyButton>
                </div>
                <AssistantMessage content={m.content} />
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="ios-card flex w-fit items-center gap-2 rounded-2xl px-4 py-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1" aria-hidden>
              <span
                className="size-1.5 rounded-full bg-primary"
                style={{ animation: "typing-dot 1.1s infinite ease-in-out" }}
              />
              <span
                className="size-1.5 rounded-full bg-primary"
                style={{ animation: "typing-dot 1.1s 0.18s infinite ease-in-out" }}
              />
              <span
                className="size-1.5 rounded-full bg-primary"
                style={{ animation: "typing-dot 1.1s 0.36s infinite ease-in-out" }}
              />
            </span>
            <span>Đang phân tích…</span>
          </div>
        )}
      </div>

      {/* Pinned Composer — text-base (16px) trên mobile để iOS Safari không bao giờ auto-zoom hay đẩy lệch màn hình */}
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          send(text);
        }}
        className="flex w-full min-w-0 shrink-0 items-center gap-2 border-t border-emerald-500/15 bg-card p-2 sm:p-2.5"
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Đặt câu hỏi về thu chi của bạn..."
          className="h-10 min-w-0 flex-1 border-0 bg-muted/40 px-3 text-base shadow-none focus-visible:ring-1 md:text-sm"
          aria-label="Câu hỏi"
        />
        <Button
          type="submit"
          size="icon"
          disabled={busy || !text.trim()}
          className="size-10 shrink-0 rounded-xl"
          aria-label="Gửi"
        >
          <SolarIcon icon={arrowUpBold} className="size-4" />
        </Button>
      </form>
    </div>
  );
}
