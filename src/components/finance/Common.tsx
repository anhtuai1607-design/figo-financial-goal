import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import arrowLeftDownBold from "@iconify-icons/solar/arrow-left-down-bold";
import arrowRightUpBold from "@iconify-icons/solar/arrow-right-up-bold";
import copyLinear from "@iconify-icons/solar/copy-linear";
import documentTextBold from "@iconify-icons/solar/document-text-bold";
import roundTransferHorizontalBold from "@iconify-icons/solar/round-transfer-horizontal-bold";
import unreadLinear from "@iconify-icons/solar/unread-linear";
import { toast } from "sonner";
import type { Transaction } from "@/lib/types";
import { categoryToneClass, getCategory, type Category } from "@/lib/categories";
import { formatDateTime, formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SquirrelMascot } from "@/components/mascot/SquirrelMascot";
import { SolarIcon } from "@/components/ui/solar-icon";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="relative mb-6 grid min-w-0 gap-3 border-b border-emerald-500/15 pb-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-px left-0 h-[1.5px] w-28 rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400"
      />
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-[1.85rem] [text-wrap:balance]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </motion.header>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "relative min-w-0 rounded-2xl border border-emerald-950/10 bg-card/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_22px_-10px_rgba(5,150,105,0.1)] transition-[border-color,box-shadow] duration-200 hover:border-emerald-500/30 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_32px_-14px_rgba(5,150,105,0.18)] dark:border-emerald-400/15 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_-10px_rgba(0,0,0,0.52)] dark:hover:border-emerald-400/30 sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function CategoryBadge({
  category,
  size = "md",
  className,
}: {
  category: Category;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "size-8 rounded-[10px]"
      : size === "lg"
        ? "size-12 rounded-2xl"
        : "size-10 rounded-[13px]";
  const iconDims = size === "sm" ? "size-[17px]" : size === "lg" ? "size-[26px]" : "size-[21px]";
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center transition-transform duration-150",
        dims,
        categoryToneClass(category.hue),
        className,
      )}
    >
      <SolarIcon icon={category.icon} className={iconDims} />
    </span>
  );
}

export function CopyButton({
  value,
  label = "Đã sao chép",
  className,
  ariaLabel = "Sao chép",
  children,
}: {
  value: string;
  label?: string;
  className?: string;
  ariaLabel?: string;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(label);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Không thể sao chép vào bộ nhớ tạm.");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={ariaLabel}
      className={cn(
        "tactile inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/70 px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-primary/35 hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      {copied ? (
        <SolarIcon icon={unreadLinear} className="size-3.5 text-income" />
      ) : (
        <SolarIcon icon={copyLinear} className="size-3.5" />
      )}
      {children}
    </button>
  );
}

export function AnimatedVnd({ value, className }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = value;
    if (start === end) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(end);
      return;
    }

    let raf = 0;
    const duration = 380;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={cn("tabular-nums", className)}>{formatVnd(display)}</span>;
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-h-48 flex-col items-center justify-center px-4 py-8 text-center"
    >
      <div className="mb-3 flex size-16 items-center justify-center rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/12 via-teal-400/10 to-amber-400/12 shadow-[0_8px_24px_-12px_rgba(16,185,129,0.28)]">
        <SquirrelMascot mood="encourage" size={52} />
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export function TransactionRow({
  tx,
  account,
  onClick,
}: {
  tx: Transaction;
  account?: string | undefined;
  onClick?: (() => void) | undefined;
}) {
  const category = getCategory(tx.categoryId);
  const transferIcon =
    tx.type === "income"
      ? arrowLeftDownBold
      : tx.type === "expense"
        ? arrowRightUpBold
        : roundTransferHorizontalBold;
  return (
    <button
      type="button"
      onClick={onClick}
      className="tactile group flex w-full items-center gap-3.5 rounded-xl px-2.5 py-3 text-left transition-all duration-150 hover:bg-accent/55 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_4px_12px_-6px_rgba(5,150,105,0.14)]"
    >
      <CategoryBadge category={category} className="group-hover:scale-105 group-hover:shadow-sm" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <span className="truncate">{tx.note || category.name}</span>
          {tx.receipt && (
            <SolarIcon
              icon={documentTextBold}
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          )}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground tabular-nums">
          {category.name} · {account || "Tài khoản"} · {formatDateTime(tx.date)}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-right text-sm font-bold tabular-nums",
          tx.type === "income"
            ? "text-income"
            : tx.type === "expense"
              ? "text-expense"
              : "text-foreground",
        )}
      >
        <span className="flex items-center justify-end gap-1">
          <SolarIcon icon={transferIcon} className="size-3.5 opacity-80" />
          {formatVnd(tx.type === "expense" ? -tx.amount : tx.amount, {
            sign: tx.type !== "transfer",
          })}
        </span>
      </span>
    </button>
  );
}

export const metaFor = (title: string, description: string) => [
  { title: `${title} — FiGo` },
  { name: "description", content: description },
  { property: "og:title", content: `${title} — FiGo` },
  { property: "og:description", content: description },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
];
