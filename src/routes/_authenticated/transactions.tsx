import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import addBold from "@iconify-icons/solar/add-bold";
import closeLinear from "@iconify-icons/solar/close-linear";
import documentTextLinear from "@iconify-icons/solar/document-text-linear";
import exportLinear from "@iconify-icons/solar/export-linear";
import magnifierLinear from "@iconify-icons/solar/magnifier-linear";
import penLinear from "@iconify-icons/solar/pen-linear";
import trashBinTrashLinear from "@iconify-icons/solar/trash-bin-trash-linear";
import { SolarIcon } from "@/components/ui/solar-icon";
import { TransactionDetail } from "@/components/transactions/TransactionDetail";
import type { Transaction } from "@/lib/types";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  PageHeader,
  Panel,
  TransactionRow,
  metaFor,
} from "@/components/finance/Common";
import { categoriesByType, getCategory } from "@/lib/categories";
import { exportCsv, exportXlsx } from "@/lib/export";
import { monthKey } from "@/lib/format";
import { useFiGo } from "@/lib/store";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/transactions")({
  head: () => ({
    meta: metaFor(
      "Sổ giao dịch",
      "Tìm kiếm, lọc, thêm và xuất toàn bộ giao dịch tài chính của bạn.",
    ),
  }),
  component: TransactionsPage,
});

const TYPE_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "expense", label: "Chi" },
  { value: "income", label: "Thu" },
  { value: "transfer", label: "Chuyển quỹ" },
] as const;

function TransactionsPage() {
  const txs = useFiGo((s) => s.transactions);
  const accounts = useFiGo((s) => s.accounts);
  const remove = useFiGo((s) => s.removeTransaction);
  const openTx = useUI((s) => s.openTxSheet);
  const requestConfirm = useUI((s) => s.requestConfirm);

  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [month, setMonth] = useState(monthKey());

  const customCats = useFiGo((s) => s.customCategories);
  const hiddenCats = useFiGo((s) => s.hiddenCategories);
  const allCategories = useMemo(() => {
    void customCats;
    void hiddenCats;
    return [
      ...categoriesByType("expense"),
      ...categoriesByType("income"),
      ...categoriesByType("transfer"),
    ];
  }, [customCats, hiddenCats]);

  const filtered = useMemo(() => {
    void customCats;
    return txs.filter((tx) => {
      const q = search.toLocaleLowerCase("vi");
      let txMonth = "";
      try {
        txMonth = monthKey(tx.date);
      } catch {
        txMonth = tx.date.slice(0, 7);
      }
      return (
        (!q ||
          tx.note?.toLocaleLowerCase("vi").includes(q) ||
          getCategory(tx.categoryId).name.toLocaleLowerCase("vi").includes(q)) &&
        (type === "all" || tx.type === type) &&
        (category === "all" || tx.categoryId === category) &&
        (!month || txMonth === month)
      );
    });
  }, [txs, search, type, category, month, customCats]);

  const [detail, setDetail] = useState<Transaction | null>(null);
  const deleteTx = async (id: string) => {
    const ok = await requestConfirm({
      title: "Xoá giao dịch này?",
      description: "Số dư tài khoản liên quan sẽ được tự động cập nhật lại.",
      confirmLabel: "Xoá giao dịch",
    });
    if (!ok) return false;
    remove(id);
    toast.success("Đã xoá giao dịch.");
    return true;
  };

  return (
    <div>
      <PageHeader
        title="Sổ thu chi"
        subtitle={`${filtered.length} giao dịch phù hợp`}
        action={
          <Button variant="luxury" onClick={() => openTx()}>
            <SolarIcon icon={addBold} /> Ghi giao dịch
          </Button>
        }
      />

      <Panel className="mb-5 space-y-3 overflow-hidden">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative grid w-full grid-cols-4 rounded-xl border border-border bg-muted p-0.5 text-xs font-medium sm:w-auto">
            {TYPE_TABS.map((tab) => {
              const active = type === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setType(tab.value)}
                  className={cn(
                    "tactile relative z-10 rounded-lg px-3 py-1.5 transition-colors",
                    active
                      ? "font-semibold text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="tx-type-tab"
                      className="absolute inset-0 -z-10 rounded-lg border border-emerald-500/20 bg-card shadow-xs"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                exportXlsx(filtered, accounts);
                toast.success("Đang tải báo cáo Excel.");
              }}
              title="Xuất Excel"
            >
              <SolarIcon icon={exportLinear} /> Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                exportCsv(filtered, accounts);
                toast.success("Đang tải báo cáo CSV.");
              }}
              title="Xuất CSV"
            >
              <SolarIcon icon={documentTextLinear} /> CSV
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative min-w-0">
            <SolarIcon
              icon={magnifierLinear}
              className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm ghi chú, danh mục..."
              className="pl-9 pr-8"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Xoá từ khoá tìm kiếm"
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <SolarIcon icon={closeLinear} className="size-4" />
              </button>
            )}
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả danh mục</SelectItem>
              {allCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Chọn tháng"
            className="tabular-nums"
          />
        </div>
      </Panel>

      <Panel className="p-2 sm:p-3">
        {filtered.length ? (
          <div className="divide-y divide-border/60">
            {filtered.map((tx) => (
              <div key={tx.id} className="group flex items-center">
                <div className="min-w-0 flex-1">
                  <TransactionRow
                    tx={tx}
                    account={accounts.find((a) => a.id === tx.accountId)?.name}
                    onClick={() => setDetail(tx)}
                  />
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => openTx({ tx })}
                  className="shrink-0 text-muted-foreground hover:text-primary"
                  aria-label="Sửa giao dịch"
                >
                  <SolarIcon icon={penLinear} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => void deleteTx(tx.id)}
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label="Xoá giao dịch"
                >
                  <SolarIcon icon={trashBinTrashLinear} />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Không tìm thấy giao dịch"
            text="Thử thay đổi bộ lọc hoặc ghi nhận một giao dịch mới."
            action={
              <Button onClick={() => openTx()}>
                <SolarIcon icon={addBold} /> Ghi giao dịch
              </Button>
            }
          />
        )}
      </Panel>

      <TransactionDetail
        tx={detail}
        accounts={accounts}
        onClose={() => setDetail(null)}
        onEdit={(t) => {
          setDetail(null);
          openTx({ tx: t });
        }}
        onDelete={async (t) => {
          if (await deleteTx(t.id)) setDetail(null);
        }}
      />
    </div>
  );
}
