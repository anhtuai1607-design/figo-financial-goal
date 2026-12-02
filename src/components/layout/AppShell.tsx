import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMemo, type ReactNode } from "react";
import { toast } from "sonner";
import { motion } from "motion/react";
import addBold from "@iconify-icons/solar/add-bold";
import billListBold from "@iconify-icons/solar/bill-list-bold";
import billListLinear from "@iconify-icons/solar/bill-list-linear";
import book2Bold from "@iconify-icons/solar/book-2-bold";
import book2Linear from "@iconify-icons/solar/book-2-linear";
import fireBold from "@iconify-icons/solar/fire-bold";
import fireLinear from "@iconify-icons/solar/fire-linear";
import logout2Linear from "@iconify-icons/solar/logout-2-linear";
import moonBold from "@iconify-icons/solar/moon-bold";
import roundTransferHorizontalBold from "@iconify-icons/solar/round-transfer-horizontal-bold";
import roundTransferHorizontalLinear from "@iconify-icons/solar/round-transfer-horizontal-linear";
import settingsBold from "@iconify-icons/solar/settings-bold";
import settingsLinear from "@iconify-icons/solar/settings-linear";
import starsMinimalisticBold from "@iconify-icons/solar/stars-minimalistic-bold";
import starsMinimalisticLinear from "@iconify-icons/solar/stars-minimalistic-linear";
import sun2Bold from "@iconify-icons/solar/sun-2-bold";
import targetBold from "@iconify-icons/solar/target-bold";
import targetLinear from "@iconify-icons/solar/target-linear";
import walletMoneyBold from "@iconify-icons/solar/wallet-money-bold";
import walletMoneyLinear from "@iconify-icons/solar/wallet-money-linear";
import widget5Bold from "@iconify-icons/solar/widget-5-bold";
import widget5Linear from "@iconify-icons/solar/widget-5-linear";
import { SolarIcon, type SolarIconData } from "@/components/ui/solar-icon";
import { supabase } from "@/integrations/supabase/client";
import { flushCloudSync } from "@/lib/cloud-sync";
import { clearSessionUserArtifacts } from "@/lib/seamless-reload";
import { computeLoggingStreak } from "@/lib/finance";
import { useFiGo } from "@/lib/store";
import { useUI } from "@/lib/ui-store";
import { useMobileViewport } from "@/lib/mobile-viewport";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { TransactionSheet } from "@/components/transactions/TransactionSheet";
import { SessionGuard, clearActivityMark } from "@/components/auth/SessionGuard";
import { BillReminderWatcher } from "@/components/bills/BillReminderWatcher";
import {
  MobileSquirrelTrigger,
  SidebarSquirrelWidget,
  SquirrelCompanion,
} from "@/components/mascot/SquirrelCompanion";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AccountMenu, NotificationBell } from "./TopBar";

const NAV = [
  { to: "/", label: "Tổng quan", icon: widget5Linear, activeIcon: widget5Bold },
  {
    to: "/transactions",
    label: "Sổ thu chi",
    icon: roundTransferHorizontalLinear,
    activeIcon: roundTransferHorizontalBold,
  },
  { to: "/budgets", label: "Ngân sách", icon: walletMoneyLinear, activeIcon: walletMoneyBold },
  { to: "/bills", label: "Hóa đơn", icon: billListLinear, activeIcon: billListBold },
  { to: "/goals", label: "Mục tiêu", icon: targetLinear, activeIcon: targetBold },
  {
    to: "/assistant",
    label: "Trợ lý AI",
    icon: starsMinimalisticLinear,
    activeIcon: starsMinimalisticBold,
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useFiGo((s) => s.hydrated);
  const txs = useFiGo((s) => s.transactions);
  const openTxSheet = useUI((s) => s.openTxSheet);
  const { theme, toggle } = useTheme();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { keyboardOpen, visualOffsetTop, isCompactViewport } = useMobileViewport();

  const { streak, loggedToday } = useMemo(() => computeLoggingStreak(txs), [txs]);
  const isAssistantRoute = pathname === "/assistant";

  async function signOut() {
    await flushCloudSync();
    await supabase.auth.signOut({ scope: "local" });
    clearActivityMark();
    clearSessionUserArtifacts();
    useFiGo.setState({ hydrated: false });
    useFiGo.getState().resetAll();
    toast.success("Đã đăng xuất");
    navigate({ to: "/auth", replace: true });
  }

  if (pathname.startsWith("/auth"))
    return <div className="min-h-dvh w-full max-w-full overflow-x-clip">{children}</div>;

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip lg:flex">
      {/* Desktop sidebar */}
      <aside className="relative sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto border-r border-emerald-500/15 bg-sidebar p-5 lg:flex">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-emerald-500/[0.06] via-teal-500/[0.02] to-transparent"
        />
        <Link to="/" className="tactile relative group flex items-center gap-3 px-1.5">
          <Logo />
          <div>
            <div className="text-base font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
              FiGo
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">
              Tài chính & Mục tiêu
            </div>
          </div>
        </Link>

        {/* Real daily logging streak readout */}
        <div
          className={cn(
            "mt-4 flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition-all",
            streak > 0 && loggedToday
              ? "border-amber-400/35 bg-gradient-to-br from-amber-500/10 via-card to-emerald-500/5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_6px_18px_-10px_rgba(217,119,6,0.28)]"
              : "border-border bg-muted/50",
          )}
        >
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-xl",
              streak > 0 && loggedToday
                ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/30"
                : "bg-card text-muted-foreground",
            )}
          >
            <SolarIcon
              icon={streak > 0 && loggedToday ? fireBold : fireLinear}
              className="size-4"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tabular-nums text-foreground">
              {streak > 0 ? `Chuỗi ${streak} ngày` : "Nhịp ghi sổ"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {loggedToday ? "Hôm nay đã ghi nhận" : "Chưa ghi giao dịch hôm nay"}
            </p>
          </div>
        </div>

        <nav className="mt-4 flex flex-1 flex-col gap-1">
          {NAV.map((n) => {
            const active = pathname === n.to;
            return (
              <Link
                key={n.to}
                to={n.to}
                className={cn(
                  "tactile relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  active
                    ? "text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-600 via-primary to-teal-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_16px_-6px_rgba(5,150,105,0.5)]"
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                <SolarIcon
                  icon={active ? n.activeIcon : n.icon}
                  className="relative z-10 size-[19px] shrink-0"
                />
                <span className="relative z-10">{n.label}</span>
              </Link>
            );
          })}
          <Link
            to="/settings"
            className={cn(
              "tactile relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              pathname === "/settings"
                ? "text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground",
            )}
          >
            {pathname === "/settings" && (
              <motion.span
                layoutId="nav-active"
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-600 via-primary to-teal-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_16px_-6px_rgba(5,150,105,0.5)]"
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
            <SolarIcon
              icon={pathname === "/settings" ? settingsBold : settingsLinear}
              className="relative z-10 size-[19px] shrink-0"
            />
            <span className="relative z-10">Tài khoản & Cài đặt</span>
          </Link>
        </nav>

        {/* Always-visible, non-obstructive Squirrel companion inside sidebar */}
        {hydrated && <SidebarSquirrelWidget />}

        <Button
          variant="luxury"
          onClick={() => openTxSheet()}
          className="mt-3 h-10 rounded-xl text-sm font-semibold"
        >
          <SolarIcon icon={addBold} className="size-4" /> Ghi giao dịch
        </Button>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={toggle}
            className="h-9 rounded-xl text-xs text-muted-foreground hover:text-foreground"
          >
            {theme === "dark" ? (
              <SolarIcon icon={sun2Bold} className="size-4 text-amber-400" />
            ) : (
              <SolarIcon icon={moonBold} className="size-4" />
            )}
            {theme === "dark" ? "Sáng" : "Tối"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={signOut}
            className="h-9 rounded-xl text-xs text-muted-foreground hover:border-destructive/35 hover:bg-destructive/10 hover:text-destructive"
          >
            <SolarIcon icon={logout2Linear} className="size-4" /> Thoát
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & iPad fixed header — strictly inset-x-0 and keeps Dynamic Island center gap empty */}
        <header
          data-mobile-header
          style={
            isCompactViewport && keyboardOpen && visualOffsetTop > 0
              ? { transform: `translate3d(0, ${visualOffsetTop}px, 0)` }
              : undefined
          }
          className="fixed inset-x-0 top-0 z-30 grid w-full grid-cols-[minmax(0,1fr)_6.25rem_minmax(0,1fr)] items-center border-b border-emerald-500/15 bg-background/96 px-3 pb-2.5 pt-[max(env(safe-area-inset-top),0.65rem)] shadow-[0_4px_18px_-12px_rgba(5,150,105,0.16)] sm:grid-cols-[minmax(0,1fr)_8.5rem_minmax(0,1fr)] sm:px-4 lg:hidden"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Logo size={26} />
            <span className="truncate text-base font-bold tracking-tight">FiGo</span>
          </div>
          <div aria-hidden className="h-8" />
          <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-1.5">
            <Link
              to="/guide"
              aria-label="Hướng dẫn"
              title="Hướng dẫn sử dụng"
              className={cn(
                "tactile flex size-7 shrink-0 items-center justify-center rounded-xl border text-xs font-semibold transition-colors sm:h-9 sm:w-auto sm:gap-1.5 sm:px-2.5",
                pathname === "/guide"
                  ? "border-emerald-500/40 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm"
                  : "border-emerald-500/25 bg-card text-emerald-700 hover:border-emerald-500/45 hover:bg-accent dark:text-emerald-300",
              )}
            >
              <SolarIcon
                icon={pathname === "/guide" ? book2Bold : book2Linear}
                className="size-4 shrink-0"
              />
              <span className="hidden whitespace-nowrap sm:inline">Hướng dẫn</span>
            </Link>
            {hydrated && <MobileSquirrelTrigger />}
            <NotificationBell />
            <AccountMenu />
          </div>
        </header>

        {/* Desktop top menu bar */}
        <header className="sticky top-0 z-30 hidden h-15 items-center justify-between gap-6 border-b border-emerald-500/15 bg-background/95 px-8 shadow-[0_6px_24px_-18px_rgba(5,150,105,0.2)] lg:flex">
          <nav
            aria-label="Thanh điều hướng nhanh"
            className="flex min-w-0 items-center gap-1 text-[13px] font-medium"
          >
            {NAV.map((n) => {
              const active = pathname === n.to;
              return (
                <Link
                  key={`top-${n.to}`}
                  to={n.to}
                  className={cn(
                    "tactile relative rounded-lg px-2.5 py-1.5 whitespace-nowrap shrink-0 transition-colors",
                    active
                      ? "font-semibold text-primary"
                      : "text-muted-foreground hover:bg-accent/55 hover:text-foreground",
                  )}
                >
                  {n.label}
                  {active && (
                    <motion.span
                      layoutId="top-nav-bar"
                      className="absolute inset-x-2.5 -bottom-[11px] h-[2px] rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/guide"
              className={cn(
                "tactile luxury-sheen inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-all",
                pathname === "/guide"
                  ? "border-amber-200/50 bg-gradient-to-r from-emerald-600 via-primary to-teal-600 text-white shadow-[0_6px_16px_-6px_rgba(5,150,105,0.5)]"
                  : "border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 via-teal-500/8 to-amber-500/10 text-emerald-700 hover:border-emerald-500/50 hover:from-emerald-500/16 hover:to-amber-500/16 dark:text-emerald-300",
              )}
            >
              <SolarIcon
                icon={pathname === "/guide" ? book2Bold : book2Linear}
                className="size-4 shrink-0"
              />
              <span>Hướng dẫn</span>
            </Link>
            <NotificationBell />
            <AccountMenu />
          </div>
        </header>
        <main
          className={cn(
            "mx-auto w-full min-w-0 max-w-6xl flex-1",
            isAssistantRoute
              ? "px-2.5 pt-[calc(env(safe-area-inset-top,0px)+3.85rem)] pb-2 sm:px-4 lg:px-8 lg:pb-3 lg:pt-2"
              : "px-4 pb-4 pt-[calc(env(safe-area-inset-top,0px)+4.1rem)] safe-bottom lg:px-8 lg:pb-12 lg:pt-2",
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile & iPad bottom nav: hidden automatically when soft keyboard is open */}
      {!keyboardOpen && (
        <nav className="fixed inset-x-0 bottom-0 z-40 w-full px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] lg:hidden">
          <div className="relative mx-auto grid max-w-lg grid-cols-5 items-center rounded-2xl border border-emerald-500/20 bg-card/98 px-1 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-12px_rgba(5,150,105,0.24)] dark:border-emerald-400/20 dark:bg-card/96 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_14px_34px_-12px_rgba(0,0,0,0.65)]">
            {NAV.slice(0, 2).map((n) => (
              <NavItem key={n.to} {...n} active={pathname === n.to} />
            ))}
            <button
              type="button"
              onClick={() => openTxSheet()}
              aria-label="Thêm giao dịch"
              className="tactile luxury-sheen mx-auto flex size-11 items-center justify-center rounded-xl border border-amber-200/40 bg-gradient-to-br from-emerald-500 via-primary to-teal-600 text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_6px_18px_-4px_rgba(5,150,105,0.55),0_0_0_3px_rgba(16,185,129,0.14)]"
            >
              <SolarIcon icon={addBold} className="size-5" />
            </button>
            {[NAV[3], NAV[5]].map((n) => (
              <NavItem key={n.to} {...n} active={pathname === n.to} />
            ))}
          </div>
        </nav>
      )}

      <TransactionSheet />
      <ConfirmDialog />
      <SessionGuard />
      {hydrated && <BillReminderWatcher />}
      {hydrated && <SquirrelCompanion />}
    </div>
  );
}

function NavItem({
  to,
  label,
  icon,
  activeIcon,
  active,
}: {
  to: string;
  label: string;
  icon: SolarIconData;
  activeIcon: SolarIconData;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "tactile relative flex min-w-0 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      {active && (
        <motion.span
          layoutId="bottom-active"
          className="absolute inset-x-1 top-0 h-full rounded-xl bg-accent"
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
      <SolarIcon icon={active ? activeIcon : icon} className="relative z-10 size-[20px]" />
      <span className="relative z-10">{label}</span>
    </Link>
  );
}

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <img
      src="/logo.png"
      alt="FiGo"
      width={size}
      height={size}
      decoding="async"
      className="shrink-0 rounded-xl border border-border/60 shadow-2xs"
      style={{ width: size, height: size }}
    />
  );
}

export function Splash() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
      <motion.div
        animate={{ opacity: [0.7, 1, 0.7] }}
        transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
      >
        <Logo size={56} />
      </motion.div>
      <div className="text-sm font-medium text-muted-foreground">Đang đồng bộ sổ dữ liệu…</div>
    </div>
  );
}
