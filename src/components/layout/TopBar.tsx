import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import bellBingBold from "@iconify-icons/solar/bell-bing-bold";
import bellLinear from "@iconify-icons/solar/bell-linear";
import billListBold from "@iconify-icons/solar/bill-list-bold";
import book2Linear from "@iconify-icons/solar/book-2-linear";
import keyMinimalisticLinear from "@iconify-icons/solar/key-minimalistic-linear";
import logout2Linear from "@iconify-icons/solar/logout-2-linear";
import moonBold from "@iconify-icons/solar/moon-bold";
import settingsLinear from "@iconify-icons/solar/settings-linear";
import sun2Bold from "@iconify-icons/solar/sun-2-bold";
import targetBold from "@iconify-icons/solar/target-bold";
import targetLinear from "@iconify-icons/solar/target-linear";
import userRoundedLinear from "@iconify-icons/solar/user-rounded-linear";
import walletMoneyBold from "@iconify-icons/solar/wallet-money-bold";
import walletMoneyLinear from "@iconify-icons/solar/wallet-money-linear";
import { SolarIcon } from "@/components/ui/solar-icon";
import { supabase } from "@/integrations/supabase/client";
import { flushCloudSync } from "@/lib/cloud-sync";
import { clearSessionUserArtifacts } from "@/lib/seamless-reload";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { activeBudgets, budgetProgress, goalStats } from "@/lib/finance";
import { formatVnd, monthKey } from "@/lib/format";
import { getCategory } from "@/lib/categories";
import { useFiGo } from "@/lib/store";
import { billAlerts } from "@/lib/reminders";
import { format } from "date-fns";
import { clearActivityMark } from "@/components/auth/SessionGuard";
import { useTheme } from "@/lib/theme";

function useNotifications() {
  const bills = useFiGo((s) => s.bills);
  const budgets = useFiGo((s) => s.budgets);
  const goals = useFiGo((s) => s.goals);
  const txs = useFiGo((s) => s.transactions);
  return useMemo(() => {
    const items: {
      id: string;
      kind: "bill" | "budget" | "goal";
      title: string;
      detail: string;
      billId?: string;
      danger?: boolean;
    }[] = [];
    for (const a of billAlerts(bills)) {
      items.push({
        id: "b" + a.bill.id,
        kind: "bill",
        billId: a.bill.id,
        danger: a.overdue,
        title: a.bill.name,
        detail: `${formatVnd(a.bill.amount)} · ${a.overdue ? `quá hạn ${-a.daysLeft} ngày` : a.daysLeft === 0 ? "đến hạn hôm nay" : `còn ${a.daysLeft} ngày (${format(a.due, "dd/MM")})`}`,
      });
    }
    for (const b of activeBudgets(budgets)) {
      const p = budgetProgress(b, txs);
      if (p.status === "safe") continue;
      const name = b.categoryId === "all" ? "Toàn bộ chi tiêu" : getCategory(b.categoryId).name;
      items.push({
        id: "g" + b.id,
        kind: "budget",
        danger: p.status === "over",
        title: `Ngân sách ${name}`,
        detail:
          p.status === "over"
            ? `Đã vượt hạn mức (${Math.round(p.pct)}%)`
            : `Đã dùng ${Math.round(p.pct)}% hạn mức`,
      });
    }
    for (const g of goals) {
      const s = goalStats(g);
      if (!s.done && s.daysLeft <= 30)
        items.push({
          id: "o" + g.id,
          kind: "goal",
          danger: s.daysLeft < 0,
          title: g.name,
          detail:
            s.daysLeft < 0
              ? "Đã quá hạn mục tiêu"
              : `Còn ${s.daysLeft} ngày, thiếu ${formatVnd(s.remaining)}`,
        });
    }
    return items;
  }, [bills, budgets, goals, txs]);
}

export function NotificationBell() {
  const items = useNotifications();
  const toggleBillPaid = useFiGo((s) => s.toggleBillPaid);
  const icons = { bill: billListBold, budget: walletMoneyBold, goal: targetBold };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Thông báo"
          className="relative size-7 rounded-xl border-emerald-500/20 bg-card hover:border-emerald-500/40 sm:size-9"
        >
          {items.length > 0 ? (
            <SolarIcon
              icon={bellBingBold}
              className="size-[19px] text-amber-600 dark:text-amber-400"
            />
          ) : (
            <SolarIcon icon={bellLinear} className="size-[18px]" />
          )}
          {items.length > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-semibold tabular-nums text-white dark:bg-amber-500">
              {items.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(22rem,calc(100vw-2rem))] rounded-xl border-border p-0"
      >
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
          <span className="text-sm font-semibold">Thông báo</span>
          {items.length > 0 && (
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {items.length} mục
            </span>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {items.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">Không có thông báo mới.</p>
          )}
          {items.map((n) => {
            const iconData = icons[n.kind];
            return (
              <div
                key={n.id}
                className="flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-muted/60"
              >
                <div
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[10px] ${
                    n.danger
                      ? "bg-destructive/12 text-destructive"
                      : "bg-amber-500/14 text-amber-600 dark:text-amber-400"
                  }`}
                >
                  <SolarIcon icon={iconData} className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{n.title}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{n.detail}</p>
                </div>
                {n.billId && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 px-2.5 text-xs"
                    onClick={() => {
                      if (!n.billId) return;
                      toggleBillPaid(n.billId, monthKey(), true);
                      toast.success("Đã ghi nhận khoản đã trả");
                    }}
                  >
                    Đã trả
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function AccountMenu() {
  const navigate = useNavigate();
  const userName = useFiGo((s) => s.userName);
  const setUserName = useFiGo((s) => s.setUserName);
  const { theme, toggle } = useTheme();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [dlg, setDlg] = useState<null | "info" | "name" | "password">(null);
  const [name, setName] = useState("");
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!alive) return;
      setEmail(data.user?.email ?? "");
      if (data.user)
        supabase
          .from("profiles")
          .select("phone, birth_year")
          .eq("id", data.user.id)
          .maybeSingle()
          .then(({ data: p }) => {
            if (!alive) return;
            setPhone(p?.phone ?? "");
            setBirthYear(p?.birth_year ? String(p.birth_year) : "");
          });
    });
    return () => {
      alive = false;
    };
  }, []);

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

  function saveName(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 1 || n.length > 60) {
      toast.error("Tên dài 1–60 ký tự");
      return;
    }
    setUserName(n);
    setDlg(null);
    toast.success("Đã đổi tên hiển thị");
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 6) {
      toast.error("Mật khẩu mới tối thiểu 6 ký tự");
      return;
    }
    if (pw !== pw2) {
      toast.error("Mật khẩu nhập lại không khớp");
      return;
    }
    setBusy(true);
    const { error: e1 } = await supabase.auth.signInWithPassword({ email, password: cur });
    if (e1) {
      setBusy(false);
      toast.error("Mật khẩu hiện tại không đúng");
      return;
    }
    const { error } = await supabase.auth.updateUser({
      password: pw,
      current_password: cur,
    } as never);
    setBusy(false);
    if (error) {
      toast.error(/pwned|weak/i.test(error.message) ? "Mật khẩu quá dễ đoán" : error.message);
      return;
    }
    setDlg(null);
    setCur("");
    setPw("");
    setPw2("");
    toast.success("Đã đổi mật khẩu");
  }

  const initial = (userName || email || "?").trim().charAt(0).toUpperCase();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label="Tài khoản"
            className="size-7 rounded-xl border-emerald-500/20 bg-card font-semibold text-foreground hover:border-emerald-500/40 sm:size-9"
          >
            {initial}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60 rounded-xl border-border">
          <DropdownMenuLabel>
            <p className="truncate font-semibold">{userName || "Bạn"}</p>
            <p className="truncate text-xs font-normal text-muted-foreground">{email}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDlg("info")}>
            <SolarIcon icon={userRoundedLinear} /> Thông tin tài khoản
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setName(userName);
              setDlg("name");
            }}
          >
            <SolarIcon icon={userRoundedLinear} /> Đổi tên hiển thị
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDlg("password")}>
            <SolarIcon icon={keyMinimalisticLinear} /> Đổi mật khẩu
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={toggle}>
            {theme === "dark" ? (
              <SolarIcon icon={sun2Bold} className="text-amber-400" />
            ) : (
              <SolarIcon icon={moonBold} />
            )}{" "}
            {theme === "dark" ? "Chế độ sáng" : "Chế độ tối"}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/budgets">
              <SolarIcon icon={walletMoneyLinear} /> Ngân sách
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/goals">
              <SolarIcon icon={targetLinear} /> Mục tiêu tiết kiệm
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/guide">
              <SolarIcon icon={book2Linear} /> Hướng dẫn sử dụng
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/settings">
              <SolarIcon icon={settingsLinear} /> Cài đặt
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={signOut} className="text-destructive focus:text-destructive">
            <SolarIcon icon={logout2Linear} /> Đăng xuất
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dlg !== null} onOpenChange={(o) => !o && setDlg(null)}>
        <DialogContent className="max-w-sm">
          {dlg === "info" && (
            <>
              <DialogHeader>
                <DialogTitle>Thông tin tài khoản</DialogTitle>
              </DialogHeader>
              <dl className="divide-y divide-border rounded-xl border border-border bg-muted/40 px-4 text-sm">
                <div className="flex justify-between gap-3 py-2.5">
                  <dt className="text-muted-foreground">Tên hiển thị</dt>
                  <dd className="font-medium">{userName}</dd>
                </div>
                <div className="flex justify-between gap-3 py-2.5">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="truncate font-medium">{email}</dd>
                </div>
                {phone && (
                  <div className="flex justify-between gap-3 py-2.5">
                    <dt className="text-muted-foreground">Số điện thoại</dt>
                    <dd className="font-medium tabular-nums">{phone}</dd>
                  </div>
                )}
                {birthYear && (
                  <div className="flex justify-between gap-3 py-2.5">
                    <dt className="text-muted-foreground">Năm sinh</dt>
                    <dd className="font-medium tabular-nums">{birthYear}</dd>
                  </div>
                )}
              </dl>
            </>
          )}
          {dlg === "name" && (
            <form onSubmit={saveName} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Đổi tên hiển thị</DialogTitle>
              </DialogHeader>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoFocus
              />
              <Button type="submit" className="w-full">
                Lưu
              </Button>
            </form>
          )}
          {dlg === "password" && (
            <form onSubmit={savePassword} className="space-y-3">
              <DialogHeader>
                <DialogTitle>Đổi mật khẩu</DialogTitle>
              </DialogHeader>
              <div>
                <Label htmlFor="cpw">Mật khẩu hiện tại</Label>
                <Input
                  id="cpw"
                  type="password"
                  className="mt-1"
                  value={cur}
                  onChange={(e) => setCur(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
              <div>
                <Label htmlFor="npw">Mật khẩu mới</Label>
                <Input
                  id="npw"
                  type="password"
                  className="mt-1"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div>
                <Label htmlFor="npw2">Nhập lại mật khẩu mới</Label>
                <Input
                  id="npw2"
                  type="password"
                  className="mt-1"
                  value={pw2}
                  onChange={(e) => setPw2(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                Đổi mật khẩu
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
