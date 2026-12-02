import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import addBold from "@iconify-icons/solar/add-bold";
import calendarLinear from "@iconify-icons/solar/calendar-linear";
import checkCircleBold from "@iconify-icons/solar/check-circle-bold";
import galleryBold from "@iconify-icons/solar/gallery-bold";
import penLinear from "@iconify-icons/solar/pen-linear";
import targetBold from "@iconify-icons/solar/target-bold";
import trashBinTrashLinear from "@iconify-icons/solar/trash-bin-trash-linear";
import wadOfMoneyBold from "@iconify-icons/solar/wad-of-money-bold";
import { SolarIcon } from "@/components/ui/solar-icon";
import { Loader2 } from "lucide-react";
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
import { EmptyState, PageHeader, Panel, metaFor } from "@/components/finance/Common";
import { goalStats, accountBalance } from "@/lib/finance";
import { formatDate, formatVnd, formatVndInput, parseVndInput } from "@/lib/format";
import { useFiGo } from "@/lib/store";
import { useUI } from "@/lib/ui-store";
import { compressImage } from "@/lib/image";
import { validateImageFile } from "@/lib/image-utils";
import type { Goal } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({
    meta: metaFor(
      "Mục tiêu tiết kiệm",
      "Lập quỹ, theo dõi tiến độ và biết số tiền cần góp mỗi tháng.",
    ),
  }),
  component: GoalsPage,
});

const DEPOSIT_CHIPS = [
  { label: "+100k", value: 100_000 },
  { label: "+500k", value: 500_000 },
  { label: "+1tr", value: 1_000_000 },
];

function GoalsPage() {
  const goals = useFiGo((s) => s.goals);
  const accounts = useFiGo((s) => s.accounts);
  const add = useFiGo((s) => s.addGoal);
  const update = useFiGo((s) => s.updateGoal);
  const remove = useFiGo((s) => s.removeGoal);
  const deposit = useFiGo((s) => s.depositGoal);
  const txs = useFiGo((s) => s.transactions);
  const triggerMascot = useUI((s) => s.triggerMascot);
  const requestConfirm = useUI((s) => s.requestConfirm);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [image, setImage] = useState<string | undefined>();
  const [imgBusy, setImgBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [depositing, setDepositing] = useState<Goal | null>(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [accountId, setAccountId] = useState("");

  const show = (goal?: Goal) => {
    setEditing(goal ?? null);
    setName(goal?.name ?? "");
    setTarget(goal ? formatVndInput(goal.target) : "");
    setDeadline(
      goal?.deadline.slice(0, 10) ??
        new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    );
    setImage(goal?.image);
    setOpen(true);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseVndInput(target);
    if (!name.trim() || !value || !deadline) {
      toast.error("Vui lòng điền đủ thông tin.");
      return;
    }
    if (editing) {
      update(editing.id, {
        name: name.trim(),
        target: value,
        deadline: new Date(`${deadline}T23:59:59`).toISOString(),
        image,
      });
    } else {
      add({
        name: name.trim(),
        target: value,
        deadline: new Date(`${deadline}T23:59:59`).toISOString(),
        emoji: "",
        image,
      });
    }
    toast.success(editing ? "Đã cập nhật mục tiêu." : "Đã tạo mục tiêu mới.");
    triggerMascot({
      mood: editing ? "happy" : "celebrate",
      message: editing
        ? `Đã cập nhật mục tiêu "${name.trim()}".`
        : `Đã khởi tạo quỹ mục tiêu "${name.trim()}".`,
    });
    setOpen(false);
  };

  const submitDeposit = (e: FormEvent) => {
    e.preventDefault();
    if (!depositing) return;
    const value = parseVndInput(depositAmount);
    if (!value) {
      toast.error("Số tiền phải lớn hơn 0 đ.");
      return;
    }
    const err = deposit(depositing.id, value, accountId);
    if (err) {
      toast.error(err);
      return;
    }
    const finished = depositing.saved + value >= depositing.target;
    toast.success("Đã nạp tiền vào mục tiêu.");
    triggerMascot({
      mood: "celebrate",
      message: finished
        ? `Hoàn thành 100% mục tiêu "${depositing.name}".`
        : `Đã góp +${formatVnd(value)} vào quỹ "${depositing.name}".`,
    });
    setDepositing(null);
  };

  return (
    <div>
      <PageHeader
        title="Mục tiêu tiết kiệm"
        subtitle="Phân bổ kế hoạch tích luỹ theo lộ trình định kỳ"
        action={
          <Button variant="luxury" onClick={() => show()}>
            <SolarIcon icon={addBold} className="size-4" /> Tạo mục tiêu
          </Button>
        }
      />

      {goals.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal, idx) => {
            const st = goalStats(goal);
            return (
              <motion.div
                key={goal.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Panel className="relative h-full overflow-hidden">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent"
                  />
                  <div className="relative h-36 overflow-hidden rounded-xl border border-emerald-500/15 bg-muted/50">
                    {goal.image ? (
                      <img src={goal.image} alt={goal.name} className="size-full object-cover" />
                    ) : (
                      <div className="relative flex size-full items-center justify-center bg-gradient-to-br from-emerald-500/15 via-teal-400/12 to-amber-400/15 text-emerald-600 dark:from-emerald-950/60 dark:via-teal-950/50 dark:to-amber-950/30 dark:text-emerald-300">
                        <span
                          aria-hidden
                          className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-[radial-gradient(circle,rgba(252,211,77,0.28),transparent_70%)]"
                        />
                        <SolarIcon icon={targetBold} className="relative size-11" />
                      </div>
                    )}
                    <div className="absolute right-1.5 top-1.5 flex rounded-lg border border-white/15 bg-black/65 [&_button]:text-white">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        onClick={() => show(goal)}
                        aria-label="Sửa mục tiêu"
                      >
                        <SolarIcon icon={penLinear} className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 hover:text-red-300"
                        onClick={async () => {
                          const ok = await requestConfirm({
                            title: `Xoá mục tiêu "${goal.name}"?`,
                            description:
                              "Số tiền đã tích luỹ trong mục tiêu này sẽ không còn được theo dõi.",
                            confirmLabel: "Xoá mục tiêu",
                            destructive: true,
                          });
                          if (!ok) return;
                          remove(goal.id);
                          toast.success("Đã xoá mục tiêu.");
                        }}
                        aria-label="Xoá mục tiêu"
                      >
                        <SolarIcon icon={trashBinTrashLinear} className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <h2 className="mt-4 text-base font-semibold">{goal.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {formatVnd(goal.saved)} / {formatVnd(goal.target)}
                  </p>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: st.pct / 100 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: "left" }}
                      className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400 via-primary to-teal-400"
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-xs tabular-nums">
                    <strong className="font-semibold text-primary">{st.pct}%</strong>
                    <span className="text-muted-foreground">Còn {formatVnd(st.remaining)}</span>
                  </div>
                  <div className="mt-4 rounded-xl border border-border bg-muted/35 p-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2 tabular-nums">
                      <SolarIcon icon={calendarLinear} className="size-3.5 shrink-0" /> Hạn{" "}
                      {formatDate(goal.deadline)} ·{" "}
                      {st.daysLeft >= 0 ? `${st.daysLeft} ngày nữa` : `quá ${-st.daysLeft} ngày`}
                    </div>
                    {!st.done && (
                      <div className="mt-2 flex items-center gap-2 tabular-nums">
                        <SolarIcon
                          icon={wadOfMoneyBold}
                          className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        />{" "}
                        Gợi ý góp {formatVnd(st.perMonth)}/tháng
                      </div>
                    )}
                  </div>
                  <Button
                    className="mt-4 w-full"
                    variant={st.done ? "outline" : "luxury"}
                    disabled={st.done}
                    onClick={() => {
                      setDepositing(goal);
                      setDepositAmount("");
                      setAccountId(accounts[0]?.id ?? "");
                    }}
                  >
                    {st.done ? (
                      <>
                        <SolarIcon icon={checkCircleBold} className="size-4" /> Đã hoàn thành
                      </>
                    ) : (
                      <>
                        <SolarIcon icon={addBold} className="size-4" /> Nạp tiền vào quỹ
                      </>
                    )}
                  </Button>
                </Panel>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="Chưa có mục tiêu"
            text="Khởi tạo quỹ dự phòng hoặc mục tiêu tài sản đầu tiên."
            action={
              <Button onClick={() => show()}>
                <SolarIcon icon={addBold} className="size-4" /> Tạo mục tiêu
              </Button>
            }
          />
        </Panel>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-1.5rem)] rounded-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa mục tiêu" : "Tạo mục tiêu"}</DialogTitle>
            <DialogDescription>FiGo sẽ tính mức tích lũy khuyến nghị mỗi tháng.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label>Tên mục tiêu</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Quỹ dự phòng 6 tháng"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Số tiền cần đạt</Label>
              <Input
                value={target}
                onChange={(e) => setTarget(formatVndInput(parseVndInput(e.target.value)))}
                inputMode="numeric"
                className="mt-1 tabular-nums"
              />
            </div>
            <div>
              <Label>Ngày hoàn thành dự kiến</Label>
              <Input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1 tabular-nums"
              />
            </div>
            <div>
              <Label>Ảnh minh hoạ (tuỳ chọn)</Label>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const check = validateImageFile({
                    name: f.name || "",
                    type: f.type || "",
                    size: f.size,
                  });
                  if (!check.ok) {
                    toast.error(check.reason);
                    return;
                  }
                  setImgBusy(true);
                  try {
                    setImage(await compressImage(f, { maxDimension: 960, quality: 0.75 }));
                  } catch (err) {
                    toast.error((err as Error)?.message || "Không thể xử lý ảnh này.");
                  } finally {
                    setImgBusy(false);
                  }
                }}
              />
              {image ? (
                <div className="relative mt-2 overflow-hidden rounded-xl border border-border">
                  <img src={image} alt="Ảnh mục tiêu" className="h-40 w-full object-cover" />
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    className="absolute right-2 top-2"
                    onClick={() => setImage(undefined)}
                    aria-label="Xoá ảnh"
                  >
                    <SolarIcon icon={trashBinTrashLinear} className="size-4" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={imgBusy}
                  onClick={() => fileRef.current?.click()}
                  className="mt-2 flex h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-xs text-muted-foreground transition-colors hover:border-primary/40 disabled:opacity-60"
                >
                  {imgBusy ? (
                    <Loader2 className="size-6 animate-spin text-primary" />
                  ) : (
                    <SolarIcon icon={galleryBold} className="size-6 text-primary/70" />
                  )}
                  {imgBusy ? "Đang tối ưu ảnh mục tiêu…" : "Tải ảnh mục tiêu"}
                </button>
              )}
            </div>
            <Button type="submit" disabled={imgBusy} className="w-full">
              Lưu mục tiêu
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(depositing)} onOpenChange={(v) => !v && setDepositing(null)}>
        <DialogContent className="w-[calc(100%-1.5rem)] rounded-xl">
          <DialogHeader>
            <DialogTitle>Nạp quỹ</DialogTitle>
            <DialogDescription>{depositing?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitDeposit} className="space-y-4">
            <div>
              <Label>Số tiền nạp</Label>
              <Input
                value={depositAmount}
                onChange={(e) => setDepositAmount(formatVndInput(parseVndInput(e.target.value)))}
                inputMode="numeric"
                className="mt-1 h-10 tabular-nums"
              />
              {depositing && (
                <>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DEPOSIT_CHIPS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() =>
                          setDepositAmount(formatVndInput(parseVndInput(depositAmount) + c.value))
                        }
                        className="tactile rounded-lg border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium tabular-nums hover:border-primary/40 hover:bg-accent/60"
                      >
                        {c.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setDepositAmount(
                          formatVndInput(Math.max(0, depositing.target - depositing.saved)),
                        )
                      }
                      className="tactile rounded-lg border border-primary/25 bg-accent px-2.5 py-1 text-xs font-medium text-primary hover:bg-accent/80"
                    >
                      Đủ mục tiêu
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    Mục tiêu còn cần {formatVnd(Math.max(0, depositing.target - depositing.saved))}
                  </p>
                </>
              )}
            </div>
            <div>
              <Label>Trừ từ tài khoản</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} · {formatVnd(accountBalance(a, txs))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full">
              Xác nhận nạp tiền
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
