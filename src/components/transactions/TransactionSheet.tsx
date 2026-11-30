import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import cameraBold from "@iconify-icons/solar/camera-bold";
import trashBinTrashLinear from "@iconify-icons/solar/trash-bin-trash-linear";
import { SolarIcon } from "@/components/ui/solar-icon";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { categoriesByType } from "@/lib/categories";
import { CategoryPicker } from "@/components/finance/CategoryPicker";
import { cn } from "@/lib/utils";
import { accountBalance, activeBudgets, budgetProgress } from "@/lib/finance";
import { formatVnd, formatVndInput, monthKey, parseVndInput } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { validateImageFile } from "@/lib/image-utils";
import { useFiGo } from "@/lib/store";
import type { TransactionType } from "@/lib/types";
import { useUI } from "@/lib/ui-store";

// Đổi một thời điểm sang chuỗi "YYYY-MM-DDTHH:mm" theo GIỜ ĐỊA PHƯƠNG của máy.
const toLocalInput = (value: Date | string) => {
  const d = new Date(value);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const nowLocal = () => toLocalInput(new Date());

const QUICK_AMOUNTS = [
  { label: "+50k", value: 50_000 },
  { label: "+100k", value: 100_000 },
  { label: "+200k", value: 200_000 },
  { label: "+500k", value: 500_000 },
  { label: "+1tr", value: 1_000_000 },
];

export function TransactionSheet() {
  const open = useUI((s) => s.txSheetOpen);
  const editing = useUI((s) => s.editingTx);
  const preset = useUI((s) => s.presetType);
  const close = useUI((s) => s.closeTxSheet);
  const triggerMascot = useUI((s) => s.triggerMascot);
  const accounts = useFiGo((s) => s.accounts);
  const txs = useFiGo((s) => s.transactions);
  const budgets = useFiGo((s) => s.budgets);
  const add = useFiGo((s) => s.addTransaction);
  const update = useFiGo((s) => s.updateTransaction);
  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("an_uong");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [date, setDate] = useState(nowLocal());
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<string | undefined>();
  const [imgBusy, setImgBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const nextType = editing?.type ?? preset;
    setType(nextType);
    setAmount(editing ? formatVndInput(editing.amount) : "");
    setCategoryId(editing?.categoryId ?? categoriesByType(nextType)[0]?.id ?? "an_uong");
    setAccountId(editing?.accountId ?? accounts[0]?.id ?? "");
    setToAccountId(editing?.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? "");
    setDate(editing ? toLocalInput(editing.date) : nowLocal());
    setNote(editing?.note ?? "");
    setReceipt(editing?.receipt);
  }, [open, editing, preset, accounts]);

  const changeType = (next: string) => {
    const valid = next as TransactionType;
    setType(valid);
    setCategoryId(categoriesByType(valid)[0]?.id ?? "transfer");
  };

  const selectSourceAccount = (nextId: string) => {
    setAccountId(nextId);
    if (toAccountId === nextId) {
      const alt = accounts.find((a) => a.id !== nextId);
      setToAccountId(alt?.id ?? "");
    }
  };

  const addQuickAmount = (delta: number) => {
    const next = parseVndInput(amount) + delta;
    setAmount(formatVndInput(next));
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const check = validateImageFile({
      name: file.name || "",
      type: file.type || "",
      size: file.size,
    });
    if (!check.ok) {
      toast.error(check.reason);
      return;
    }
    setImgBusy(true);
    try {
      setReceipt(await compressImage(file, { maxDimension: 1080, quality: 0.76 }));
      toast.success("Đã thêm ảnh hoá đơn.");
    } catch (err) {
      toast.error((err as Error)?.message || "Không thể xử lý ảnh này.");
    } finally {
      setImgBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = parseVndInput(amount);
    if (value <= 0) {
      toast.error("Số tiền phải lớn hơn 0 đ.");
      return;
    }
    if (!accountId) {
      toast.error("Vui lòng chọn tài khoản.");
      return;
    }
    if (type === "transfer" && (!toAccountId || toAccountId === accountId)) {
      toast.error("Tài khoản nhận phải khác tài khoản nguồn.");
      return;
    }
    if (type === "expense" || type === "transfer") {
      const acc = accounts.find((a) => a.id === accountId);
      if (acc) {
        const others = editing ? txs.filter((t) => t.id !== editing.id) : txs;
        const balance = accountBalance(acc, others);
        if (value > balance) {
          toast.error(
            `Số dư ${acc.name} không đủ: còn ${formatVnd(balance)}, không thể ${type === "expense" ? "chi" : "chuyển"} ${formatVnd(value)}.`,
          );
          return;
        }
      }
    }
    const parsedDate = new Date(date);
    if (!date || Number.isNaN(parsedDate.getTime())) {
      toast.error("Vui lòng chọn ngày giờ hợp lệ.");
      return;
    }
    const cleanNote = note.trim();
    const data = {
      type,
      amount: value,
      categoryId: type === "transfer" ? "transfer" : categoryId,
      accountId,
      ...(type === "transfer" && { toAccountId }),
      date: parsedDate.toISOString(),
      ...(cleanNote && { note: cleanNote }),
      ...(receipt && { receipt }),
    };
    if (editing) {
      update(editing.id, data);
      toast.success("Đã cập nhật giao dịch.");
      triggerMascot({
        mood: "happy",
        message: `Đã cập nhật giao dịch ${formatVnd(value)}.`,
      });
    } else {
      add(data);
      toast.success("Đã thêm giao dịch.");
      if (type === "income") {
        triggerMascot({
          mood: "celebrate",
          message: `Đã ghi nhận khoản thu +${formatVnd(value)}.`,
        });
      } else if (type === "transfer") {
        triggerMascot({
          mood: "happy",
          message: `Đã chuyển ${formatVnd(value)} giữa hai tài khoản.`,
        });
      } else {
        let warned = false;
        const previewTxs = [{ ...data, id: "preview", createdAt: data.date }, ...txs];
        for (const budget of activeBudgets(budgets, monthKey(data.date))) {
          if (budget.categoryId !== "all" && budget.categoryId !== categoryId) continue;
          const status = budgetProgress(budget, previewTxs, monthKey(data.date));
          if (status.status === "over") {
            toast.warning("Bạn đã vượt hạn mức tháng này.");
            triggerMascot({
              mood: "warn",
              message: `Khoản chi ${formatVnd(value)} đã đưa hạn mức vượt ${Math.round(status.pct)}%.`,
            });
            warned = true;
          } else if (status.status === "warning") {
            toast.warning(`Hạn mức đã dùng ${status.pct}%.`);
            if (!warned) {
              triggerMascot({
                mood: "warn",
                message: `Lưu ý: hạn mức tháng đã dùng ${status.pct}%.`,
              });
              warned = true;
            }
          }
        }
        if (!warned) {
          triggerMascot({
            mood: "happy",
            message: `Đã ghi nhận khoản chi ${formatVnd(value)}.`,
          });
        }
      }
    }
    close();
  };

  const balanceOf = (a: (typeof accounts)[number]) =>
    accountBalance(a, editing ? txs.filter((t) => t.id !== editing.id) : txs);
  const accountChips = (
    label: string,
    value: string,
    onChange: (id: string) => void,
    list: typeof accounts,
  ) => (
    <div>
      <Label>{label}</Label>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {list.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onChange(a.id)}
            className={cn(
              "shrink-0 rounded-xl border px-3.5 py-2 text-left transition-colors",
              a.id === value
                ? "border-primary bg-accent/70 ring-1 ring-primary"
                : "border-border bg-card hover:bg-muted/50",
            )}
          >
            <div className="text-sm font-semibold">{a.name}</div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {formatVnd(balanceOf(a))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(value) => !value && close()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] grid-cols-[minmax(0,1fr)] overflow-x-hidden overflow-y-auto rounded-xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Sửa giao dịch" : "Ghi giao dịch mới"}</DialogTitle>
          <DialogDescription className="sr-only">Nhập thông tin giao dịch</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <div className="grid grid-cols-3 rounded-xl border border-border bg-muted p-1">
            {(
              [
                ["expense", "Chi"],
                ["income", "Thu"],
                ["transfer", "Chuyển quỹ"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => changeType(value)}
                className={cn(
                  "tactile rounded-lg py-1.5 text-sm font-semibold transition-colors",
                  type === value
                    ? value === "expense"
                      ? "bg-rose-600 text-white shadow-xs"
                      : value === "income"
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-sky-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-muted/30 px-4 py-3.5 text-center">
            <Label
              htmlFor="tx-amount"
              className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground"
            >
              Số tiền (VNĐ)
            </Label>
            <div className="mt-1 flex items-center justify-center gap-1">
              <Input
                id="tx-amount"
                inputMode="numeric"
                autoFocus
                value={amount}
                onChange={(e) => setAmount(formatVndInput(parseVndInput(e.target.value)))}
                placeholder="0"
                className="h-12 max-w-[75%] border-0 bg-transparent p-0 text-center text-3xl font-bold tabular-nums text-foreground shadow-none focus-visible:ring-0"
              />
              <span className="text-xl font-semibold text-muted-foreground">đ</span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {QUICK_AMOUNTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => addQuickAmount(q.value)}
                  className="tactile rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold tabular-nums text-foreground hover:border-primary/40 hover:bg-accent/60"
                >
                  {q.label}
                </button>
              ))}
              {parseVndInput(amount) > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount("")}
                  className="tactile rounded-lg border border-border bg-card px-2 py-1 text-xs text-muted-foreground hover:text-destructive"
                >
                  Xoá
                </button>
              )}
            </div>
          </div>

          {type !== "transfer" && (
            <CategoryPicker type={type} value={categoryId} onChange={setCategoryId} />
          )}

          {accountChips(
            type === "transfer"
              ? "Từ tài khoản"
              : type === "income"
                ? "Nhận vào tài khoản"
                : "Trả từ tài khoản",
            accountId,
            selectSourceAccount,
            accounts,
          )}
          {type === "transfer" &&
            (accounts.length < 2 ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
                Cần ít nhất 2 tài khoản (ví dụ: Tiền mặt và Ngân hàng) để thực hiện chuyển quỹ.
              </p>
            ) : (
              accountChips(
                "Đến tài khoản",
                toAccountId,
                setToAccountId,
                accounts.filter((a) => a.id !== accountId),
              )
            ))}

          <div>
            <Label htmlFor="tx-date">Ngày giờ</Label>
            <Input
              id="tx-date"
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 h-10 tabular-nums"
            />
          </div>
          <div>
            <Label htmlFor="tx-note">Ghi chú</Label>
            <Textarea
              id="tx-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Ăn trưa cùng đối tác"
              className="mt-1 min-h-16"
            />
          </div>

          <input ref={fileRef} type="file" accept="image/*" onChange={upload} className="hidden" />
          {receipt ? (
            <div className="relative overflow-hidden rounded-xl border border-border">
              <img src={receipt} alt="Ảnh hoá đơn" className="max-h-48 w-full object-cover" />
              <Button
                type="button"
                size="icon"
                variant="destructive"
                onClick={() => setReceipt(undefined)}
                className="absolute right-2 top-2"
                aria-label="Xoá ảnh hoá đơn"
              >
                <SolarIcon icon={trashBinTrashLinear} />
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={imgBusy}
              onClick={() => fileRef.current?.click()}
              className="h-10 w-full"
            >
              {imgBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <SolarIcon icon={cameraBold} className="size-4" />
              )}
              {imgBusy ? "Đang tối ưu ảnh hoá đơn…" : "Đính kèm ảnh hoá đơn"}
            </Button>
          )}
          <Button
            type="submit"
            disabled={imgBusy || (type === "transfer" && accounts.length < 2)}
            className={cn(
              "h-11 w-full rounded-xl text-sm font-semibold",
              type === "expense"
                ? "bg-rose-600 text-white shadow-[0_3px_12px_-3px_rgba(225,29,72,0.4)] hover:bg-rose-600/92"
                : type === "transfer"
                  ? "bg-sky-600 text-white shadow-[0_3px_12px_-3px_rgba(2,132,199,0.4)] hover:bg-sky-600/92"
                  : "bg-primary text-primary-foreground hover:bg-primary/92",
            )}
          >
            {editing ? "Lưu thay đổi" : "Lưu giao dịch"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
