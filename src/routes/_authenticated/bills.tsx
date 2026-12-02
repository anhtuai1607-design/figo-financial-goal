import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { format, getDaysInMonth } from "date-fns";
import { vi } from "date-fns/locale";
import addBold from "@iconify-icons/solar/add-bold";
import altArrowLeftLinear from "@iconify-icons/solar/alt-arrow-left-linear";
import altArrowRightLinear from "@iconify-icons/solar/alt-arrow-right-linear";
import bellBold from "@iconify-icons/solar/bell-bold";
import bellOffLinear from "@iconify-icons/solar/bell-off-linear";
import broomBold from "@iconify-icons/solar/broom-bold";
import checkCircleBold from "@iconify-icons/solar/check-circle-bold";
import penLinear from "@iconify-icons/solar/pen-linear";
import restartBold from "@iconify-icons/solar/restart-bold";
import trashBinTrashLinear from "@iconify-icons/solar/trash-bin-trash-linear";
import unreadLinear from "@iconify-icons/solar/unread-linear";
import { SolarIcon } from "@/components/ui/solar-icon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CategoryPicker } from "@/components/finance/CategoryPicker";
import { CategoryBadge, EmptyState, PageHeader, Panel, metaFor } from "@/components/finance/Common";
import { getCategory } from "@/lib/categories";
import { accountBalance, billStatus } from "@/lib/finance";
import { formatVnd, formatVndInput, parseVndInput } from "@/lib/format";
import { useFiGo } from "@/lib/store";
import { useUI } from "@/lib/ui-store";
import type { Bill } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/bills")({
  head: () => ({
    meta: metaFor(
      "Hoá đơn định kỳ",
      "Theo dõi ngày đến hạn và đánh dấu các khoản thanh toán hàng tháng.",
    ),
  }),
  component: BillsPage,
});

const WEEK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const mkOf = (d: Date) => format(d, "yyyy-MM");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function BillsPage() {
  const bills = useFiGo((s) => s.bills);
  const accounts = useFiGo((s) => s.accounts);
  const txs = useFiGo((s) => s.transactions);
  const add = useFiGo((s) => s.addBill);
  const update = useFiGo((s) => s.updateBill);
  const trash = useFiGo((s) => s.trashBill);
  const restore = useFiGo((s) => s.restoreBill);
  const emptyTrash = useFiGo((s) => s.emptyBillTrash);
  const remove = useFiGo((s) => s.removeBill);
  const toggle = useFiGo((s) => s.toggleBillPaid);
  const triggerMascot = useUI((s) => s.triggerMascot);
  const requestConfirm = useUI((s) => s.requestConfirm);

  const today = new Date();
  const nowKey = mkOf(today);
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [picker, setPicker] = useState(false);
  const [pickYear, setPickYear] = useState(today.getFullYear());
  const [listTab, setListTab] = useState<"active" | "trash">("active");
  const listSectionRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("dien_nuoc");
  const [account, setAccount] = useState("");
  const [dueDay, setDueDay] = useState("1");
  const [reminder, setReminder] = useState(true);

  const mk = mkOf(cursor);
  const dim = getDaysInMonth(cursor);
  const lead = (cursor.getDay() + 6) % 7;
  const visibleInMonth = (b: Bill) => !b.trashedAt && (!b.startMonth || mk >= b.startMonth);
  const onDay = (day: number) =>
    bills.filter((b) => visibleInMonth(b) && Math.min(b.dueDay, dim) === day);
  const selDay =
    selected.getFullYear() === cursor.getFullYear() && selected.getMonth() === cursor.getMonth()
      ? selected.getDate()
      : null;
  const dayBills = selDay ? onDay(selDay) : [];
  const dayActiveBills = dayBills.filter((b) => !billStatus(b, mk).paid);
  const dayPaidCount = dayBills.length - dayActiveBills.length;

  // Danh sách chính chỉ giữ hoá đơn chưa thanh toán; hoá đơn đã thanh toán hoặc đã xoá tạm đưa sang Thùng rác.
  const activeBills = bills
    .filter((b) => !b.trashedAt && !billStatus(b, mk).paid)
    .sort((a, b) => a.dueDay - b.dueDay);

  const trashBills = bills
    .filter((b) => Boolean(b.trashedAt) || billStatus(b, mk).paid)
    .sort((a, b) => a.dueDay - b.dueDay);

  const openTrashTab = () => {
    setListTab("trash");
    listSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goTo = (d: Date) => {
    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    setCursor(first);
    setSelected(mkOf(first) === nowKey ? today : first);
  };
  const shift = (n: number) => goTo(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));

  const show = (bill?: Bill) => {
    setEditing(bill ?? null);
    setName(bill?.name ?? "");
    setAmount(bill ? formatVndInput(bill.amount) : "");
    setCategory(bill?.categoryId ?? "dien_nuoc");
    setAccount(bill?.accountId ?? accounts[0]?.id ?? "");
    setDueDay(String(bill?.dueDay ?? selected.getDate()));
    setReminder(bill?.reminder ?? true);
    setOpen(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseVndInput(amount);
    if (!name.trim() || !value || !account) {
      toast.error("Vui lòng điền đủ thông tin.");
      return;
    }
    const data = {
      name: name.trim(),
      amount: value,
      categoryId: category,
      accountId: account,
      dueDay: Math.min(31, Math.max(1, Number(dueDay))),
      reminder,
    };
    if (editing) update(editing.id, data);
    else add({ ...data, startMonth: mkOf(selected) });
    toast.success(editing ? "Đã cập nhật hoá đơn." : "Đã thêm hoá đơn.");
    triggerMascot({
      mood: "happy",
      message: editing
        ? `Đã cập nhật lịch hoá đơn "${data.name}".`
        : `Đã thêm lịch "${data.name}" vào ngày ${data.dueDay} hàng tháng.`,
    });
    setOpen(false);
  };
  const pay = (bill: Bill, key: string, paid: boolean) => {
    if (!paid) {
      if (key > nowKey) {
        toast.error("Chưa đến kỳ thanh toán này.");
        return;
      }
      const acc = accounts.find((a) => a.id === bill.accountId);
      if (acc) {
        const bal = accountBalance(acc, txs);
        if (bill.amount > bal) {
          toast.error(`Số dư ${acc.name} không đủ (còn ${formatVnd(bal)}).`);
          return;
        }
      }
    }
    const nowPaid = toggle(bill.id, key, !paid);
    toast.success(
      nowPaid
        ? "Đã thanh toán và chuyển gọn vào Thùng rác."
        : "Đã khôi phục hoá đơn và hoàn lại số dư.",
    );
    if (nowPaid)
      triggerMascot({
        mood: "celebrate",
        message: `Đã thanh toán "${bill.name}" (${formatVnd(bill.amount)}).`,
      });
  };
  const moveToTrash = (bill: Bill) => {
    trash(bill.id);
    toast.success(`Đã chuyển "${bill.name}" vào Thùng rác.`);
  };
  const restoreFromTrash = (bill: Bill) => {
    if (bill.trashedAt) {
      restore(bill.id);
      toast.success(`Đã khôi phục "${bill.name}".`);
      return;
    }
    if (billStatus(bill, mk).paid) {
      pay(bill, mk, true);
    }
  };
  const deleteForever = async (bill: Bill) => {
    const ok = await requestConfirm({
      title: `Xoá vĩnh viễn "${bill.name}"?`,
      description: "Lịch nhắc tương lai của khoản này sẽ không còn.",
      confirmLabel: "Xoá vĩnh viễn",
      destructive: true,
    });
    if (!ok) return;
    remove(bill.id);
    toast.success("Đã xoá vĩnh viễn hoá đơn.");
  };
  const handleEmptyTrash = async () => {
    if (trashBills.length === 0) return;
    const ok = await requestConfirm({
      title: `Dọn sạch ${trashBills.length} hoá đơn trong Thùng rác?`,
      description:
        "Lịch nhắc của các hoá đơn này sẽ bị xoá hẳn (giao dịch đã chi trong Sổ thu chi vẫn được giữ nguyên).",
      confirmLabel: "Dọn sạch thùng rác",
      destructive: true,
    });
    if (!ok) return;
    emptyTrash(trashBills.map((b) => b.id));
    toast.success("Đã dọn sạch Thùng rác.");
  };

  const activeRow = (bill: Bill) => {
    const st = billStatus(bill, mk);
    const categoryMeta = getCategory(bill.categoryId);
    return (
      <div key={bill.id} className="py-3.5 first:pt-0 last:pb-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => pay(bill, mk, st.paid)}
            aria-label="Đánh dấu đã thanh toán"
            title="Đánh dấu đã thanh toán"
            className="tactile flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-card text-transparent transition hover:border-primary hover:bg-accent hover:text-primary"
          >
            <SolarIcon icon={unreadLinear} className="size-3.5" />
          </button>
          <CategoryBadge category={categoryMeta} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{bill.name}</p>
            <p className="truncate text-xs text-muted-foreground tabular-nums">
              Ngày {bill.dueDay} hàng tháng ·{" "}
              {accounts.find((a) => a.id === bill.accountId)?.name || "Tài khoản"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold tabular-nums">{formatVnd(bill.amount)}</p>
            <p
              className={cn(
                "text-xs font-medium tabular-nums",
                st.overdue
                  ? "text-destructive"
                  : st.daysLeft <= 3
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-muted-foreground",
              )}
            >
              {st.overdue
                ? `Quá hạn ${-st.daysLeft} ngày`
                : st.daysLeft === 0
                  ? "Đến hạn hôm nay"
                  : `Còn ${st.daysLeft} ngày`}
            </p>
          </div>
        </div>
        <div className="mt-1.5 flex justify-end gap-0.5">
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            onClick={() => update(bill.id, { reminder: !bill.reminder })}
            aria-label="Bật tắt nhắc nhở"
          >
            {bill.reminder ? (
              <SolarIcon icon={bellBold} className="size-4 text-primary" />
            ) : (
              <SolarIcon icon={bellOffLinear} className="size-4 text-muted-foreground" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            onClick={() => show(bill)}
            aria-label="Sửa hoá đơn"
          >
            <SolarIcon icon={penLinear} className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-muted-foreground hover:text-destructive"
            onClick={() => moveToTrash(bill)}
            aria-label="Chuyển vào thùng rác"
            title="Chuyển vào thùng rác"
          >
            <SolarIcon icon={trashBinTrashLinear} className="size-4" />
          </Button>
        </div>
      </div>
    );
  };

  const trashRow = (bill: Bill) => {
    const st = billStatus(bill, mk);
    const categoryMeta = getCategory(bill.categoryId);
    const paidThisMonth = st.paid && !bill.trashedAt;
    return (
      <div key={bill.id} className="py-3.5 first:pt-0 last:pb-0">
        <div className="flex items-center gap-3">
          <CategoryBadge category={categoryMeta} size="md" className="opacity-75" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-semibold text-muted-foreground line-through">
                {bill.name}
              </p>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                  paidThisMonth ? "bg-accent text-income" : "bg-muted text-muted-foreground",
                )}
              >
                {paidThisMonth ? (
                  <>
                    <SolarIcon icon={checkCircleBold} className="size-3" /> Đã thanh toán kỳ này
                  </>
                ) : (
                  "Đã xoá tạm"
                )}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
              Ngày {bill.dueDay} hàng tháng ·{" "}
              {accounts.find((a) => a.id === bill.accountId)?.name || "Tài khoản"}
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
            {formatVnd(bill.amount)}
          </p>
        </div>
        <div className="mt-2 flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={() => restoreFromTrash(bill)}
          >
            <SolarIcon icon={restartBold} className="size-3.5" />
            {paidThisMonth ? "Hoàn tác & Khôi phục" : "Khôi phục"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={() => deleteForever(bill)}
          >
            <SolarIcon icon={trashBinTrashLinear} className="size-3.5" />
            Xoá vĩnh viễn
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        title="Hóa đơn định kỳ"
        subtitle="Chọn một ngày trên lịch để thêm hoặc đối chiếu khoản thanh toán"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={openTrashTab} className="gap-1.5">
              <SolarIcon icon={trashBinTrashLinear} className="size-4" />
              Thùng rác
              {trashBills.length > 0 && (
                <span className="ml-0.5 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                  {trashBills.length}
                </span>
              )}
            </Button>
            <Button variant="luxury" onClick={() => show()}>
              <SolarIcon icon={addBold} className="size-4" /> Thêm hóa đơn
            </Button>
          </div>
        }
      />

      <Panel className="mb-4 overflow-hidden">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent"
        />
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setPicker(!picker);
              setPickYear(cursor.getFullYear());
            }}
            className="flex items-center gap-1.5 text-base font-semibold"
          >
            {cap(format(cursor, "MMMM, yyyy", { locale: vi }))}
            <SolarIcon
              icon={altArrowRightLinear}
              className={cn("size-4 text-muted-foreground transition", picker && "rotate-90")}
            />
          </button>
          <div className="flex items-center gap-1">
            {mk !== nowKey && (
              <button
                type="button"
                onClick={() => goTo(today)}
                className="tactile mr-1 rounded-lg border border-primary/25 bg-accent px-2.5 py-1 text-xs font-medium text-primary"
              >
                Hôm nay
              </button>
            )}
            <Button
              size="icon"
              variant="outline"
              className="size-8 rounded-lg"
              onClick={() => shift(-1)}
              aria-label="Tháng trước"
            >
              <SolarIcon icon={altArrowLeftLinear} className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="size-8 rounded-lg"
              onClick={() => shift(1)}
              aria-label="Tháng sau"
            >
              <SolarIcon icon={altArrowRightLinear} className="size-4" />
            </Button>
          </div>
        </div>

        {picker ? (
          <div className="rounded-xl border border-border bg-muted/40 p-3">
            <div className="mb-2 flex items-center justify-between">
              <Button
                size="icon"
                variant="outline"
                className="size-8 rounded-lg"
                onClick={() => setPickYear(pickYear - 1)}
                aria-label="Năm trước"
              >
                <SolarIcon icon={altArrowLeftLinear} className="size-4" />
              </Button>
              <span className="font-semibold tabular-nums">{pickYear}</span>
              <Button
                size="icon"
                variant="outline"
                className="size-8 rounded-lg"
                onClick={() => setPickYear(pickYear + 1)}
                aria-label="Năm sau"
              >
                <SolarIcon icon={altArrowRightLinear} className="size-4" />
              </Button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 12 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    goTo(new Date(pickYear, i, 1));
                    setPicker(false);
                  }}
                  className={cn(
                    "tactile rounded-lg border py-2 text-sm font-medium transition-colors",
                    pickYear === cursor.getFullYear() && i === cursor.getMonth()
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:border-primary/35 hover:bg-accent/50",
                  )}
                >
                  Th{i + 1}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-[0.05em] text-muted-foreground">
              {WEEK.map((d) => (
                <span key={d} className="py-1.5">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {Array.from({ length: lead }, (_, i) => (
                <div key={`b${i}`} />
              ))}
              {Array.from({ length: dim }, (_, i) => i + 1).map((day) => {
                const list = onDay(day);
                const isToday = mk === nowKey && day === today.getDate();
                const isSel = day === selDay;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      setSelected(new Date(cursor.getFullYear(), cursor.getMonth(), day))
                    }
                    className="tactile relative mx-auto flex h-11 w-11 flex-col items-center justify-center"
                  >
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors",
                        isToday
                          ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                          : isSel
                            ? "border border-primary/40 bg-accent font-semibold text-primary"
                            : "hover:bg-accent/55",
                      )}
                    >
                      {day}
                    </span>
                    {list.length > 0 && (
                      <span className="absolute bottom-0.5 flex gap-0.5">
                        {list.slice(0, 3).map((b) => (
                          <span
                            key={b.id}
                            className={cn(
                              "size-1 rounded-full",
                              b.paidMonths.includes(mk) ? "bg-income" : "bg-amber-600",
                            )}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </Panel>

      <Panel className="mb-4">
        <div className="mb-3 flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <p className="text-base font-semibold">
              {cap(format(selected, "EEEE, d 'tháng' M", { locale: vi }))}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {dayActiveBills.length
                ? `${dayActiveBills.length} khoản cần thanh toán`
                : dayPaidCount > 0
                  ? `Đã hoàn thành ${dayPaidCount} khoản trong ngày`
                  : "Chưa có hóa đơn"}
            </p>
          </div>
          <Button size="sm" onClick={() => show()}>
            <SolarIcon icon={addBold} className="size-4" /> Thêm
          </Button>
        </div>
        {dayActiveBills.length > 0 ? (
          <>
            <div className="divide-y divide-border/70">{dayActiveBills.map(activeRow)}</div>
            {dayPaidCount > 0 && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-primary/15 bg-accent/50 px-3 py-2 text-xs">
                <span className="font-medium text-foreground">
                  {dayPaidCount} khoản ngày này đã thanh toán
                </span>
                <button
                  type="button"
                  onClick={openTrashTab}
                  className="font-semibold text-primary hover:underline"
                >
                  Xem trong Thùng rác
                </button>
              </div>
            )}
          </>
        ) : dayPaidCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-accent/55 px-4 py-3.5 text-xs">
            <span className="flex items-center gap-2 font-medium text-foreground">
              <SolarIcon icon={checkCircleBold} className="size-4 text-income" />
              {dayPaidCount} khoản ngày {selected.getDate()} đã được thanh toán và cất gọn trong
              Thùng rác.
            </span>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={openTrashTab}>
              Mở Thùng rác
            </Button>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-muted/30 py-6 text-center text-xs text-muted-foreground">
            Ngày này chưa có khoản nào. Bấm Thêm để thiết lập cho ngày {selected.getDate()}.
          </p>
        )}
      </Panel>

      <div ref={listSectionRef} className="scroll-mt-20">
        <Panel className="overflow-hidden">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent"
          />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
            <div className="segmented relative grid grid-cols-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setListTab("active")}
                className={cn(
                  "tactile relative z-10 flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors",
                  listTab === "active"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {listTab === "active" && (
                  <motion.span
                    layoutId="bills-list-tab"
                    className="absolute inset-0 -z-10 rounded-lg border border-emerald-500/20 bg-card shadow-xs"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                <span>Cần thanh toán</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] tabular-nums",
                    listTab === "active" ? "bg-accent text-primary" : "bg-card/60",
                  )}
                >
                  {activeBills.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setListTab("trash")}
                className={cn(
                  "tactile relative z-10 flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors",
                  listTab === "trash"
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {listTab === "trash" && (
                  <motion.span
                    layoutId="bills-list-tab"
                    className="absolute inset-0 -z-10 rounded-lg border border-border bg-card shadow-xs"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                <SolarIcon icon={trashBinTrashLinear} className="size-3.5" />
                <span>Thùng rác</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] tabular-nums",
                    listTab === "trash" ? "bg-muted text-foreground" : "bg-card/60",
                  )}
                >
                  {trashBills.length}
                </span>
              </button>
            </div>

            {listTab === "trash" && trashBills.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleEmptyTrash}
                className="h-8 gap-1.5 text-xs text-destructive hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              >
                <SolarIcon icon={broomBold} className="size-3.5" />
                Dọn sạch thùng rác
              </Button>
            )}
          </div>

          {listTab === "active" ? (
            activeBills.length > 0 ? (
              <div className="divide-y divide-border/70">{activeBills.map(activeRow)}</div>
            ) : (
              <EmptyState
                title={
                  trashBills.length > 0
                    ? "Tháng này không còn hóa đơn chờ trả"
                    : "Chưa có hóa đơn định kỳ"
                }
                text={
                  trashBills.length > 0
                    ? "Mọi hóa đơn đã thanh toán hoặc đã xóa tạm đang nằm gọn trong Thùng rác."
                    : "Thêm tiền điện, nước, internet hoặc tiền trọ để FiGo tự động nhắc trước hạn."
                }
                action={
                  trashBills.length > 0 ? (
                    <Button variant="outline" onClick={() => setListTab("trash")}>
                      <SolarIcon icon={trashBinTrashLinear} className="size-4" /> Xem Thùng rác (
                      {trashBills.length})
                    </Button>
                  ) : (
                    <Button onClick={() => show()}>
                      <SolarIcon icon={addBold} className="size-4" /> Thêm hóa đơn
                    </Button>
                  )
                }
              />
            )
          ) : (
            <>
              {trashBills.length > 0 && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <SolarIcon icon={trashBinTrashLinear} className="size-4 shrink-0" />
                  <span>
                    Hóa đơn đã thanh toán trong tháng hoặc bị xóa tạm được tách riêng tại đây để
                    danh sách chính luôn gọn gàng.
                  </span>
                </div>
              )}
              {trashBills.length > 0 ? (
                <div className="divide-y divide-border/70">{trashBills.map(trashRow)}</div>
              ) : (
                <EmptyState
                  title="Thùng rác trống"
                  text="Những hóa đơn đã thanh toán xong trong kỳ hoặc bị xóa tạm sẽ nằm tại đây."
                />
              )}
            </>
          )}
        </Panel>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa hoá đơn" : "Thêm hoá đơn"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Lịch thanh toán lặp lại hàng tháng."
                : `Lặp lại hàng tháng, bắt đầu từ ${format(selected, "d/M/yyyy")}.`}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label>Tên khoản thanh toán</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Internet FPT"
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Số tiền</Label>
                <Input
                  value={amount}
                  onChange={(e) => setAmount(formatVndInput(parseVndInput(e.target.value)))}
                  inputMode="numeric"
                  className="mt-1 tabular-nums"
                />
              </div>
              <div>
                <Label>Ngày đến hạn</Label>
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="mt-1 tabular-nums"
                />
              </div>
            </div>
            <CategoryPicker type="expense" value={category} onChange={setCategory} />
            <div>
              <Label>Tài khoản thanh toán</Label>
              <Select value={account} onValueChange={setAccount}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
              <div>
                <p className="text-sm font-medium">Nhắc khi gần đến hạn</p>
                <p className="text-xs text-muted-foreground">Hiển thị cảnh báo trước 3 ngày</p>
              </div>
              <Switch checked={reminder} onCheckedChange={setReminder} />
            </div>
            <Button className="w-full" type="submit">
              Lưu hoá đơn
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
