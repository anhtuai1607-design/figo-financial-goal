import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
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
import { CopyButton, PageHeader, metaFor } from "@/components/finance/Common";
import { AssistantMessage } from "@/components/finance/AssistantMessage";
import { SquirrelMascot } from "@/components/mascot/SquirrelMascot";
import { askAssistant } from "@/lib/assistant.functions";
import { ASSISTANT_DRAFT_KEY } from "@/lib/app-updater";
import { buildAssistantContext } from "@/lib/assistant-context";
import { cleanAssistantText } from "@/lib/assistant-format";
import { totalBalance } from "@/lib/finance";
import { formatDate, formatVnd, uid } from "@/lib/format";
import { useFiGo } from "@/lib/store";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: metaFor(
      "Trợ lý AI tài chính",
      "Hỏi FiGo về chi tiêu, ngân sách, kế hoạch tiết kiệm và đầu tư cá nhân.",
    ),
  }),
  component: AssistantPage,
});

const SUGGEST = [
  "Lập kế hoạch tiết kiệm 3 triệu/tháng từ chi tiêu hiện tại",
  "Cách đầu tư chứng khoán hiệu quả nhất cho người mới với số vốn nhỏ?",
  "Tháng này tôi chi nhiều nhất vào đâu và nên cắt giảm khoản nào?",
  "Đánh giá quỹ dự phòng & sức khoẻ tài chính hiện tại của tôi",
];

type Msg = { role: "user" | "assistant"; content: string };

interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Msg[];
}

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

function useFinanceContext() {
  const s = useFiGo();
  return () =>
    buildAssistantContext({
      accounts: s.accounts,
      transactions: s.transactions,
      budgets: s.budgets,
      bills: s.bills,
      goals: s.goals,
    });
}

function AssistantPage() {
  const ask = useServerFn(askAssistant);
  const buildContext = useFinanceContext();
  const accounts = useFiGo((s) => s.accounts);
  const txs = useFiGo((s) => s.transactions);
  const sessions = useFiGo((s) => s.assistantSessions);
  const setSessions = useFiGo((s) => s.setAssistantSessions);
  const triggerMascot = useUI((s) => s.triggerMascot);
  const balance = totalBalance(accounts, txs);
  const started = useRef(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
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
  const end = useRef<HTMLDivElement>(null);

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
    const old = loadSessions();
    let list = sessions;
    if (old.length > 0) {
      const ids = new Set(sessions.map((x) => x.id));
      list = [...sessions, ...old.filter((x) => !ids.has(x.id))].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      setSessions(list);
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
    if (cur && cur.messages.length !== msgs.length) setMsgs(cur.messages);
  }, [sessions, busy, currentId]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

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
    const userMsg: Msg = { role: "user", content: q.trim() };
    const next = [...msgs, userMsg];
    setMsgs(next);
    setText("");
    setBusy(true);

    try {
      const r = await ask({ data: { context: buildContext(), messages: next.slice(-12) } });
      if (r.error) {
        toast.error(r.error);
        setMsgs(next.slice(0, -1));
        setText(q);
      } else {
        const fullMsgs: Msg[] = [...next, { role: "assistant", content: r.text }];
        setMsgs(fullMsgs);
        triggerMascot({
          mood: "happy",
          message: "Báo cáo phân tích từ Trợ lý AI đã sẵn sàng.",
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
    } catch {
      toast.error("Không kết nối được trợ lý AI.");
      setMsgs(next.slice(0, -1));
      setText(q);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-12rem)] flex-col">
      <PageHeader
        title="Trợ lý tài chính"
        subtitle="Phân tích trực tiếp trên sổ thu chi của bạn"
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
              <SolarIcon icon={historyLinear} className="size-4" />
              Lịch sử
              {sessions.length > 0 && (
                <span className="ml-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
                  {sessions.length}
                </span>
              )}
            </Button>
            <Button variant="luxury" size="sm" onClick={startNewChat}>
              <SolarIcon icon={addBold} className="size-4" />
              Phiên mới
            </Button>
          </div>
        }
      />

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
                        : "border-border bg-card hover:bg-muted/50 text-foreground",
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
                      className="size-8 shrink-0 text-muted-foreground opacity-70 hover:opacity-100 hover:text-destructive"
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

      <div className="flex-1 space-y-3 pb-28 lg:pb-6">
        {!msgs.length && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="ios-card relative overflow-hidden border-emerald-500/20 p-6 text-center"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent"
            />
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 via-teal-400/12 to-amber-400/15 shadow-[0_8px_24px_-12px_rgba(16,185,129,0.3)]">
              <SquirrelMascot mood="thinking" size={52} />
            </div>
            <p className="mt-3 text-base font-semibold">Cố vấn tài chính cá nhân FiGo</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Phân tích chi tiết theo số liệu thực tế trong sổ thu chi, lập kế hoạch tiết kiệm và
              chiến lược phân bổ vốn.
            </p>
            <p className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-1 text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
              <span>Đã đồng bộ {accounts.length} nguồn tiền</span>
              <span aria-hidden>·</span>
              <span>{txs.length} giao dịch</span>
              <span aria-hidden>·</span>
              <span>Tổng số dư {formatVnd(balance)}</span>
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {SUGGEST.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="tactile luxury-sheen rounded-xl border border-emerald-500/15 bg-muted/45 px-3.5 py-2.5 text-left text-sm font-medium transition-all hover:border-primary/45 hover:bg-accent/65 hover:shadow-xs"
                >
                  {q}
                </button>
              ))}
            </div>
          </motion.div>
        )}
        {msgs.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
          >
            {m.role === "user" ? (
              <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-amber-200/35 bg-gradient-to-r from-emerald-600 via-primary to-teal-600 px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-8px_rgba(5,150,105,0.48)]">
                {m.content}
              </div>
            ) : (
              <div className="ios-card relative max-w-[92%] space-y-2.5 rounded-2xl rounded-bl-sm px-4 py-3.5 sm:px-5">
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-700 dark:text-emerald-300">
                    Phân tích từ Trợ lý FiGo
                  </span>
                  <CopyButton
                    value={cleanAssistantText(m.content)}
                    label="Đã sao chép nội dung phân tích"
                    ariaLabel="Sao chép nội dung phân tích"
                  >
                    <span>Sao chép</span>
                  </CopyButton>
                </div>
                <AssistantMessage content={m.content} />
              </div>
            )}
          </motion.div>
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
            <span>Đang phân tích dữ liệu…</span>
          </div>
        )}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          send(text);
        }}
        className="sticky bottom-24 flex gap-2 rounded-xl border border-border bg-card/95 p-1.5 shadow-[0_8px_24px_-12px_rgba(9,9,11,0.16)] backdrop-blur-xl lg:bottom-4"
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Đặt câu hỏi về thu chi của bạn…"
          className="h-10 border-0 bg-transparent text-sm shadow-none focus-visible:ring-0"
          aria-label="Câu hỏi"
        />
        <Button
          type="submit"
          size="icon"
          disabled={busy || !text.trim()}
          className="size-10 shrink-0 rounded-lg"
          aria-label="Gửi"
        >
          <SolarIcon icon={arrowUpBold} className="size-4" />
        </Button>
      </form>
    </div>
  );
}
