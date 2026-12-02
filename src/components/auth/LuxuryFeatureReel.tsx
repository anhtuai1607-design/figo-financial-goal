import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import billCheckBold from "@iconify-icons/solar/bill-check-bold";
import cameraBold from "@iconify-icons/solar/camera-bold";
import starsMinimalisticBold from "@iconify-icons/solar/stars-minimalistic-bold";
import targetBold from "@iconify-icons/solar/target-bold";
import wallet2Bold from "@iconify-icons/solar/wallet-2-bold";
import walletMoneyBold from "@iconify-icons/solar/wallet-money-bold";
import widget5Bold from "@iconify-icons/solar/widget-5-bold";
import { SolarIcon, type SolarIconData } from "@/components/ui/solar-icon";
import { clampFrameDelta, stepReelMomentum, wrapReelOffset } from "@/lib/reel-math";
import { cn } from "@/lib/utils";

interface FeatureItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  icon: SolarIconData;
  accentBar: string;
  iconBg: string;
  glow: string;
}

const FEATURES: FeatureItem[] = [
  {
    id: "ledger",
    tag: "Sổ thu chi",
    title: "Ghi nhận chỉ một chạm",
    description: "Lưu khoản thu chi tức thì, phân loại rõ ràng theo từng nguồn tiền.",
    icon: walletMoneyBold,
    accentBar: "from-emerald-300 via-teal-200 to-amber-200",
    iconBg: "from-emerald-400 to-teal-600 shadow-emerald-500/40",
    glow: "rgba(52, 211, 153, 0.28)",
  },
  {
    id: "cards",
    tag: "Đa nguồn tiền",
    title: "Quản lý thẻ & ví",
    description: "Theo dõi đồng bộ tài khoản ngân hàng, ví điện tử và tiền mặt.",
    icon: wallet2Bold,
    accentBar: "from-amber-200 via-yellow-100 to-emerald-300",
    iconBg: "from-amber-400 to-orange-500 shadow-amber-500/40",
    glow: "rgba(251, 191, 36, 0.26)",
  },
  {
    id: "budgets",
    tag: "Ngân sách",
    title: "Kiểm soát hạn mức",
    description: "Nhắc nhở kịp thời trước khi chi tiêu chạm ngưỡng dự kiến.",
    icon: widget5Bold,
    accentBar: "from-teal-200 via-emerald-300 to-sky-300",
    iconBg: "from-teal-400 to-emerald-600 shadow-teal-500/40",
    glow: "rgba(45, 212, 191, 0.26)",
  },
  {
    id: "bills",
    tag: "Hóa đơn định kỳ",
    title: "Nhắc lịch & thùng rác",
    description: "Không bỏ lỡ kỳ thanh toán, tự động cất gọn hóa đơn đã xong.",
    icon: billCheckBold,
    accentBar: "from-orange-200 via-amber-300 to-rose-300",
    iconBg: "from-rose-500 to-amber-500 shadow-rose-500/35",
    glow: "rgba(251, 113, 133, 0.24)",
  },
  {
    id: "goals",
    tag: "Mục tiêu",
    title: "Quỹ tiết kiệm riêng",
    description: "Lập quỹ tiết kiệm riêng biệt và nạp quỹ linh hoạt từ mọi tài khoản.",
    icon: targetBold,
    accentBar: "from-emerald-200 via-lime-200 to-teal-300",
    iconBg: "from-emerald-500 to-green-600 shadow-emerald-500/40",
    glow: "rgba(16, 185, 129, 0.28)",
  },
  {
    id: "ai",
    tag: "Trợ lý AI",
    title: "Cố vấn tài chính",
    description: "Giải đáp và gợi ý cân đối chi tiêu dựa trên dữ liệu thực tế của bạn.",
    icon: starsMinimalisticBold,
    accentBar: "from-sky-200 via-indigo-200 to-emerald-200",
    iconBg: "from-sky-400 to-indigo-600 shadow-sky-500/40",
    glow: "rgba(56, 189, 248, 0.26)",
  },
  {
    id: "receipts",
    tag: "Chứng từ",
    title: "Lưu ảnh & đồng bộ",
    description: "Lưu hóa đơn sắc nét, nén nhẹ mượt mà và đồng bộ mọi thiết bị.",
    icon: cameraBold,
    accentBar: "from-emerald-300 via-cyan-200 to-amber-200",
    iconBg: "from-cyan-400 to-teal-600 shadow-cyan-500/35",
    glow: "rgba(34, 211, 238, 0.24)",
  },
];

interface LuxuryFeatureReelProps {
  compact?: boolean;
  className?: string;
}

export function LuxuryFeatureReel({ compact = false, className }: LuxuryFeatureReelProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const groupARef = useRef<HTMLDivElement>(null);

  const offsetRef = useRef(0);
  const loopWidthRef = useRef(0);
  const speedRef = useRef(compact ? 30 : 36);
  const momentumRef = useRef(0);

  const hoveringRef = useRef(false);
  const draggingRef = useRef(false);
  const touchHeldRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastClientXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const dragVelocityRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);

  // Measure single loop set width cleanly via ResizeObserver (zero layout thrashing in rAF)
  useEffect(() => {
    const groupA = groupARef.current;
    if (!groupA) return;

    const measure = () => {
      const w = groupA.getBoundingClientRect().width;
      if (w > 0) {
        loopWidthRef.current = w;
        offsetRef.current = wrapReelOffset(offsetRef.current, w);
      }
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(groupA);
    return () => ro.disconnect();
  }, [compact]);

  // Continuous GPU-composited rAF marquee: zero React re-renders per frame
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = mq?.matches ?? false;
    const onMq = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    mq?.addEventListener?.("change", onMq);

    let rafId = 0;
    let lastTime = performance.now();
    const TARGET_SPEED = compact ? 30 : 36;

    const applyTransform = () => {
      const track = trackRef.current;
      if (!track) return;
      track.style.transform = `translate3d(${-offsetRef.current.toFixed(2)}px, 0, 0)`;
    };

    const frame = (now: number) => {
      const dt = clampFrameDelta(now - lastTime);
      lastTime = now;

      const loopWidth = loopWidthRef.current;
      if (loopWidth > 0 && dt > 0 && document.visibilityState === "visible") {
        const paused =
          hoveringRef.current || draggingRef.current || touchHeldRef.current || reducedMotion;

        if (!draggingRef.current) {
          if (Math.abs(momentumRef.current) > 0) {
            offsetRef.current = wrapReelOffset(
              offsetRef.current + momentumRef.current * dt,
              loopWidth,
            );
            momentumRef.current = stepReelMomentum(momentumRef.current, dt, 6.2);
          }

          if (paused) {
            speedRef.current = 0;
          } else {
            speedRef.current += (TARGET_SPEED - speedRef.current) * Math.min(1, dt * 4.2);
            offsetRef.current = wrapReelOffset(
              offsetRef.current + speedRef.current * dt,
              loopWidth,
            );
          }
        }
        applyTransform();
      }
      if (document.visibilityState === "visible") {
        rafId = requestAnimationFrame(frame);
      }
    };

    const onVisibilityChange = () => {
      cancelAnimationFrame(rafId);
      if (document.visibilityState === "visible") {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    if (document.visibilityState === "visible") {
      rafId = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      mq?.removeEventListener?.("change", onMq);
    };
  }, [compact]);

  const onPointerEnter = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      hoveringRef.current = true;
      momentumRef.current = 0;
    }
  };

  const onPointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      hoveringRef.current = false;
    }
    if (draggingRef.current && activePointerIdRef.current === e.pointerId) {
      draggingRef.current = false;
      touchHeldRef.current = false;
      activePointerIdRef.current = null;
      setIsDragging(false);
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    activePointerIdRef.current = e.pointerId;
    draggingRef.current = true;
    touchHeldRef.current = true;
    momentumRef.current = 0;
    dragVelocityRef.current = 0;
    lastClientXRef.current = e.clientX;
    lastMoveTimeRef.current = performance.now();
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || activePointerIdRef.current !== e.pointerId) return;
    const loopWidth = loopWidthRef.current;
    if (loopWidth <= 0) return;

    const dx = lastClientXRef.current - e.clientX;
    lastClientXRef.current = e.clientX;

    const now = performance.now();
    const dt = Math.max(0.004, (now - lastMoveTimeRef.current) / 1000);
    lastMoveTimeRef.current = now;

    const instantV = Math.max(-1400, Math.min(1400, dx / dt));
    dragVelocityRef.current = dragVelocityRef.current * 0.45 + instantV * 0.55;

    offsetRef.current = wrapReelOffset(offsetRef.current + dx, loopWidth);
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-offsetRef.current.toFixed(2)}px, 0, 0)`;
    }
  };

  const endInteraction = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    draggingRef.current = false;
    touchHeldRef.current = false;
    activePointerIdRef.current = null;
    setIsDragging(false);

    if (performance.now() - lastMoveTimeRef.current < 90) {
      momentumRef.current = dragVelocityRef.current;
    } else {
      momentumRef.current = 0;
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }
  };

  const renderSet = (isDuplicate: boolean) => (
    <div
      ref={isDuplicate ? undefined : groupARef}
      aria-hidden={isDuplicate || undefined}
      className={cn("flex shrink-0 items-stretch", compact ? "gap-2.5 pr-2.5" : "gap-3.5 pr-3.5")}
    >
      {FEATURES.map((item) => (
        <article
          key={`${isDuplicate ? "dup" : "main"}-${item.id}`}
          className={cn(
            "group relative flex shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/20 bg-emerald-950/82 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_12px_28px_-14px_rgba(2,20,14,0.75)] transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-amber-200/50",
            compact ? "w-[13.5rem] p-3" : "w-[15.75rem] p-4",
          )}
        >
          {/* Ambient Luxury Top Specular Accent Hairline */}
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-x-4 top-0 h-[1.5px] rounded-full bg-gradient-to-r opacity-80 transition-opacity duration-300 group-hover:opacity-100",
              item.accentBar,
            )}
          />
          {/* Soft Aura Glow */}
          <span
            aria-hidden
            className="pointer-events-none absolute -right-7 -top-7 size-24 rounded-full opacity-60 blur-xl transition-opacity duration-300 group-hover:opacity-95"
            style={{ background: item.glow }}
          />

          <div className="relative flex items-center gap-2.5">
            <span
              className={cn(
                "flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-1 ring-white/30",
                compact ? "size-8" : "size-9",
                item.iconBg,
              )}
            >
              <SolarIcon icon={item.icon} className={compact ? "size-4" : "size-[18px]"} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-200/90">
                {item.tag}
              </p>
              <h3
                className={cn(
                  "mt-0.5 truncate font-bold tracking-tight text-white",
                  compact ? "text-[12.5px]" : "text-[13.5px]",
                )}
              >
                {item.title}
              </h3>
            </div>
          </div>

          <p
            className={cn(
              "relative mt-2.5 leading-relaxed text-emerald-50/80",
              compact ? "line-clamp-2 text-[11px]" : "line-clamp-2 text-[11.5px]",
            )}
          >
            {item.description}
          </p>
        </article>
      ))}
    </div>
  );

  return (
    <div
      ref={viewportRef}
      data-testid="luxury-feature-reel"
      aria-label="Tính năng nổi bật của FiGo"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endInteraction}
      onPointerCancel={endInteraction}
      style={{ touchAction: "pan-y" }}
      className={cn(
        "reel-mask relative w-full overflow-hidden select-none",
        isDragging ? "cursor-grabbing" : "cursor-grab",
        className,
      )}
    >
      <div
        ref={trackRef}
        data-testid="luxury-feature-reel-track"
        className="flex w-max items-stretch will-change-transform"
      >
        {renderSet(false)}
        {renderSet(true)}
      </div>
    </div>
  );
}
