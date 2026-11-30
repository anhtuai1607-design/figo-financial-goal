import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type PointerEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/layout/AppShell";
import { useFiGo } from "@/lib/store";
import { LuxuryFeatureReel } from "@/components/auth/LuxuryFeatureReel";
import { SquirrelBanner, SquirrelScene, type SquirrelMood } from "@/components/auth/SquirrelScene";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Đăng nhập — FiGo" },
      {
        name: "description",
        content:
          "Đăng nhập hoặc tạo tài khoản FiGo để quản lý tài chính cá nhân trên mọi thiết bị.",
      },
      { property: "og:title", content: "Đăng nhập — FiGo" },
      {
        property: "og:description",
        content: "Đăng nhập hoặc tạo tài khoản FiGo để quản lý tài chính cá nhân.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const EMAIL_RE = /^[^\s@.][^\s@]*@[^\s@]+\.[^\s@.]{2,}$/;
const TYPOS: Record<string, string> = {
  "gmail.con": "gmail.com",
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.comm": "gmail.com",
  "hotmai.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "yahoo.con": "yahoo.com",
  "yaho.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "icloud.con": "icloud.com",
};

function emailError(v: string) {
  const e = v.trim();
  if (!e) return "Vui lòng nhập email";
  if (!EMAIL_RE.test(e) || e.includes("..") || e.length > 255)
    return "Email chưa đúng định dạng (ví dụ: ban@gmail.com)";
  return null;
}
function emailHint(v: string) {
  const [u, d] = v.trim().toLowerCase().split("@");
  const fix = d ? TYPOS[d] : undefined;
  return fix && u ? `${u}@${fix}` : null;
}
const pwRules = (p: string) => [
  { ok: p.length >= 8, label: "Ít nhất 8 ký tự" },
  { ok: /[A-Za-z]/.test(p), label: "Có chữ cái" },
  { ok: /\d/.test(p), label: "Có chữ số" },
];

function viError(msg: string) {
  if (/invalid login/i.test(msg)) return "Email hoặc mật khẩu không đúng";
  if (/already registered|already exists/i.test(msg)) return "Email này đã được đăng ký";
  if (/pwned|weak|compromised/i.test(msg)) return "Mật khẩu quá dễ đoán, hãy chọn mật khẩu khác";
  if (/rate|too many/i.test(msg)) return "Bạn thao tác quá nhanh, thử lại sau ít phút";
  if (/network|fetch/i.test(msg)) return "Không kết nối được mạng, hãy thử lại";
  return msg;
}

const inputCls = (bad: boolean) =>
  `h-10 rounded-lg bg-muted/60 ${bad ? "border-destructive bg-destructive/5 focus-visible:ring-destructive/30" : ""}`;

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1 lg:space-y-1.5">
      <Label htmlFor={id} className="text-[13px] lg:text-sm">
        {label}
      </Label>
      {children}
      {error && (
        <p role="alert" className="flex items-center gap-1 text-xs font-medium text-destructive">
          <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.5} />
          {error}
        </p>
      )}
    </div>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const setUserName = useFiGo((s) => s.setUserName);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [name, setName] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverErr, setServerErr] = useState<{
    field: "email" | "password" | "both" | "form";
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [focusPw, setFocusPw] = useState(false);
  const [flash, setFlash] = useState<"happy" | "sad" | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [gLoading, setGLoading] = useState(false);
  const [kbOpen, setKbOpen] = useState(false);

  // Bàn phím iPhone hiện lên làm khung nhìn thấp đi: ẩn hình hoạ để dồn chỗ cho form.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setKbOpen(window.innerHeight - vv.height > 150);
    vv.addEventListener("resize", onResize);
    onResize();
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  // Sau khi quay về từ Google (hoặc đã đăng nhập sẵn), vào thẳng ứng dụng.
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive && data.session) navigate({ to: "/", replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/", replace: true });
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  async function google() {
    clear();
    setGLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) {
      setServerErr({
        field: "form",
        message: /not enabled|unsupported provider/i.test(error.message)
          ? "Đăng nhập bằng Google chưa được bật cho ứng dụng này"
          : viError(error.message),
      });
      setGLoading(false);
      flashMood("sad");
    }
  }

  const mood: SquirrelMood = flash ?? (focusPw ? "shy" : "idle");
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const clear = () => setServerErr(null);

  const errors = {
    name: mode === "up" && name.trim().length < 2 ? "Hãy nhập họ và tên (ít nhất 2 ký tự)" : null,
    email:
      emailError(email) ??
      (serverErr && (serverErr.field === "email" || serverErr.field === "both")
        ? serverErr.message
        : null),
    password: !password
      ? "Vui lòng nhập mật khẩu"
      : mode === "up" && !pwRules(password).every((r) => r.ok)
        ? "Mật khẩu chưa đủ mạnh"
        : serverErr && (serverErr.field === "password" || serverErr.field === "both")
          ? serverErr.field === "both"
            ? " "
            : serverErr.message
          : null,
    confirm: mode === "up" && confirm !== password ? "Mật khẩu nhập lại chưa khớp" : null,
  };
  const show = (k: keyof typeof errors) =>
    (touched[k] || (serverErr && (k === "email" || k === "password"))) && errors[k]
      ? errors[k]
      : null;
  const hint = mode === "up" || touched["email"] ? emailHint(email) : null;

  function flashMood(m: "happy" | "sad", ms = 1100) {
    setFlash(m);
    window.setTimeout(() => setFlash(null), ms);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirm: true });
    const order: (keyof typeof errors)[] = ["name", "email", "password", "confirm"];
    const firstBad = order.find((k) => errors[k] && !(k === "password" && serverErr));
    if (firstBad) {
      flashMood("sad");
      document.getElementById(firstBad)?.focus();
      return;
    }
    setLoading(true);
    clear();
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          setUserName(name.trim());
          await supabase
            .from("profiles")
            .update({ display_name: name.trim() })
            .eq("id", data.session.user.id);
          flashMood("happy");
          toast.success(`Chào mừng ${name.trim()} đến với FiGo!`);
          window.setTimeout(() => navigate({ to: "/", replace: true }), 650);
          return;
        }
        toast.success("Đăng ký thành công, hãy đăng nhập");
        setMode("in");
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      flashMood("happy");
      toast.success("Đăng nhập thành công");
      window.setTimeout(() => navigate({ to: "/", replace: true }), 650);
    } catch (err) {
      const message = viError((err as Error).message);
      setServerErr({
        field: /đã được đăng ký/.test(message)
          ? "email"
          : /không đúng/.test(message)
            ? "both"
            : /dễ đoán/.test(message)
              ? "password"
              : "form",
        message,
      });
      flashMood("sad");
    } finally {
      setLoading(false);
    }
  }

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPointer({
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: ((e.clientY - r.top) / r.height) * 2 - 1,
    });
  };

  const pwField = (
    id: "password" | "confirm",
    label: string,
    value: string,
    set: (v: string) => void,
    visible: boolean,
    toggle: () => void,
    auto: string,
  ) => (
    <Field id={id} label={label} error={show(id) ? (errors[id] === " " ? null : errors[id]) : null}>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={auto}
          value={value}
          onChange={(e) => {
            set(e.target.value);
            clear();
          }}
          onFocus={() => id === "password" && setFocusPw(true)}
          onBlur={() => {
            touch(id);
            if (id === "password") setFocusPw(false);
          }}
          aria-invalid={!!show(id)}
          placeholder={
            mode === "up" && id === "password" ? "Tối thiểu 8 ký tự, gồm chữ và số" : "••••••••"
          }
          className={`${inputCls(!!show(id))} pr-11`}
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background"
        >
          {visible ? (
            <EyeOff className="size-4" strokeWidth={1.5} />
          ) : (
            <Eye className="size-4" strokeWidth={1.5} />
          )}
        </button>
      </div>
    </Field>
  );

  const googleCls = mode === "up" ? "hidden lg:flex" : "flex";

  return (
    <div className="relative flex min-h-dvh flex-col gap-3 overflow-x-clip overflow-y-auto bg-[radial-gradient(70%_45%_at_92%_4%,rgba(16,185,129,0.13),transparent_62%),radial-gradient(50%_38%_at_6%_94%,rgba(217,119,6,0.085),transparent_60%)] p-3 pb-5 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5 lg:grid lg:h-auto lg:min-h-dvh lg:grid-cols-[1.16fr_0.94fr] lg:gap-8 lg:overflow-visible lg:p-4">
      {/* Subtle GPU Ambient Luxury Orbs */}
      <span
        aria-hidden
        className="animate-aurora pointer-events-none fixed -right-24 -top-24 size-80 rounded-full bg-emerald-400/15 blur-3xl lg:size-[28rem]"
      />
      <span
        aria-hidden
        className="animate-aurora pointer-events-none fixed -bottom-24 -left-20 size-72 rounded-full bg-amber-300/12 blur-3xl"
        style={{ animationDelay: "-5s" }}
      />

      {/* Unified Emerald-Champagne Luxury Showcase (Desktop full-height + Mobile/iPad seamless card with embedded Netflix reel) */}
      <div
        onPointerMove={onMove}
        onPointerLeave={() => setPointer({ x: 0, y: 0 })}
        className={`relative shrink-0 overflow-hidden rounded-3xl border border-emerald-400/40 bg-gradient-to-br from-emerald-800 via-teal-800 to-emerald-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_22px_50px_-18px_rgba(4,120,87,0.6)] lg:block lg:h-auto lg:min-h-[calc(100dvh-2rem)] ${kbOpen ? "hidden" : "block"}`}
      >
        {/* Specular Champagne Top Rim */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-10 top-0 z-20 h-px bg-gradient-to-r from-transparent via-amber-200/80 to-transparent"
        />

        {/* Mobile & iPad unified showcase: Squirrel top stage + embedded glass Netflix reel */}
        <div className="flex flex-col lg:hidden">
          <div className="relative h-[8.5rem] overflow-hidden sm:h-[11rem]">
            <SquirrelBanner mood={mood} px={pointer.x} py={pointer.y} />
            <div className="pointer-events-none absolute inset-y-0 left-0 flex w-[62%] flex-col justify-center bg-gradient-to-r from-emerald-950/92 via-emerald-950/60 to-transparent pl-4 pr-2 text-white sm:pl-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-200">
                Sổ tài chính thông minh
              </p>
              <h2 className="mt-1 text-[1.15rem] font-bold leading-[1.18] tracking-tight sm:text-2xl">
                Mọi khoản thu chi,
                <br />
                rõ ràng trong tầm tay
              </h2>
            </div>
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-emerald-950/90 to-transparent"
            />
          </div>
          <div className="relative border-t border-white/12 bg-gradient-to-b from-emerald-950/85 to-emerald-950/95 px-2.5 py-2.5 sm:px-4 sm:py-3">
            <LuxuryFeatureReel compact />
          </div>
        </div>

        {/* Desktop full-height showcase */}
        <div className="absolute inset-0 hidden lg:block">
          <SquirrelScene mood={mood} px={pointer.x} py={pointer.y} />
        </div>
        <span className="pointer-events-none absolute left-0 top-0 hidden rounded-br-2xl border-b border-r border-white/20 bg-emerald-950/50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-100/95 backdrop-blur-md lg:block">
          QUẢN LÝ TÀI CHÍNH CÁ NHÂN
        </span>
        <div className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-emerald-950/96 via-emerald-950/82 to-transparent px-7 pb-6 pt-20 text-white lg:block">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200/95">
              Dành cho sinh viên & người đi làm
            </p>
            <h2 className="mt-1 text-3xl font-bold leading-tight tracking-tight xl:text-[2.2rem]">
              Mọi khoản thu chi, rõ ràng trong tầm tay
            </h2>
            <p className="mt-1.5 max-w-lg text-sm text-emerald-50/85">
              Ghi thu chi, kiểm soát ngân sách, lịch hóa đơn và mục tiêu tiết kiệm mượt mà trên mọi
              thiết bị.
            </p>
          </div>
          <LuxuryFeatureReel className="-mx-2 px-2 py-1" />
        </div>
      </div>

      <div className="relative flex flex-auto items-center py-0.5 lg:max-h-[calc(100dvh-2rem)] lg:flex-none lg:items-stretch lg:overflow-y-auto lg:px-6 lg:py-2">
        <div className="relative mx-auto w-full max-w-[26rem] rounded-3xl border border-emerald-500/20 bg-card/92 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_24px_56px_-22px_rgba(5,150,105,0.24),0_8px_24px_-12px_rgba(217,119,6,0.12)] backdrop-blur-2xl dark:border-emerald-400/20 dark:bg-card/88 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_56px_-20px_rgba(0,0,0,0.68)] sm:p-6 lg:m-auto lg:p-7">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/65 to-transparent"
          />
          <div className="flex items-center gap-3 lg:hidden">
            <Logo size={38} />
            <div className="min-w-0">
              <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">
                {mode === "in" ? "Chào mừng trở lại" : "Tạo tài khoản"}
              </h1>
              <p className="truncate text-xs text-muted-foreground sm:text-[13px]">
                {mode === "in"
                  ? "Đăng nhập để tiếp tục quản lý tài chính"
                  : "Chỉ mất chưa đến một phút"}
              </p>
            </div>
          </div>
          <div className="hidden flex-col items-start lg:flex">
            <Logo size={46} />
            <h1 className="mt-3 text-2xl font-bold tracking-tight">
              {mode === "in" ? "Chào mừng trở lại" : "Tạo tài khoản"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "in"
                ? "Đăng nhập để tiếp tục quản lý tài chính"
                : "Chỉ mất chưa đến một phút"}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 rounded-xl border border-border bg-muted/80 p-1 text-sm font-medium lg:mt-5">
            {(["in", "up"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setTouched({});
                  clear();
                }}
                className={`tactile relative rounded-lg py-1.5 transition-colors duration-200 ${
                  mode === m
                    ? "font-semibold text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {mode === m && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-card shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_10px_-2px_rgba(5,150,105,0.22)] dark:shadow-xs"
                  />
                )}
                <span className="relative z-10">{m === "in" ? "Đăng nhập" : "Đăng ký"}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={google}
            disabled={gLoading}
            className={`${googleCls} tactile luxury-sheen mt-3 h-10 w-full items-center justify-center gap-3 rounded-xl border border-border bg-card text-sm font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_3px_10px_-4px_rgba(15,23,42,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:bg-accent/45 hover:shadow-[0_10px_24px_-8px_rgba(5,150,105,0.26)] disabled:opacity-60 lg:mt-4 lg:h-11`}
          >
            {gLoading ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
            Tiếp tục với Google
          </button>
          <div
            className={`${mode === "up" ? "hidden lg:flex" : "flex"} mt-2.5 items-center gap-3 text-xs text-muted-foreground lg:mt-4`}
          >
            <span className="h-px flex-1 bg-border" />
            hoặc dùng email
            <span className="h-px flex-1 bg-border" />
          </div>
          <form onSubmit={submit} noValidate className="mt-2.5 space-y-2.5 lg:mt-4 lg:space-y-3">
            {mode === "up" && (
              <Field id="name" label="Họ và tên" error={show("name")}>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => touch("name")}
                  aria-invalid={!!show("name")}
                  placeholder="Nguyễn Văn A"
                  maxLength={60}
                  className={inputCls(!!show("name"))}
                />
              </Field>
            )}
            <Field id="email" label="Email" error={show("email")}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clear();
                }}
                onBlur={() => touch("email")}
                aria-invalid={!!show("email")}
                placeholder="ban@gmail.com"
                className={inputCls(!!show("email"))}
              />
              {hint && (
                <button
                  type="button"
                  onClick={() => setEmail(hint)}
                  className="text-xs font-medium text-amber-700 underline dark:text-amber-400"
                >
                  Ý bạn là {hint}?
                </button>
              )}
              {serverErr && /đã được đăng ký/.test(serverErr.message) && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("in");
                    setPassword("");
                    setConfirm("");
                    setTouched({});
                    clear();
                  }}
                  className="mt-1 inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-primary"
                >
                  Đăng nhập với email này →
                </button>
              )}
            </Field>
            {pwField(
              "password",
              "Mật khẩu",
              password,
              setPassword,
              showPw,
              () => setShowPw((v) => !v),
              mode === "in" ? "current-password" : "new-password",
            )}
            {mode === "up" && !password && (
              <p className="-mt-1 text-xs text-muted-foreground">
                Mật khẩu mới dành riêng cho FiGo, <strong>không phải mật khẩu email</strong>.
              </p>
            )}
            {mode === "up" && password && (
              <ul className="-mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {pwRules(password).map((r) => (
                  <li
                    key={r.label}
                    className={`flex items-center gap-1 ${r.ok ? "text-primary" : "text-destructive"}`}
                  >
                    {r.ok ? (
                      <Check className="size-3.5" strokeWidth={1.5} />
                    ) : (
                      <AlertCircle className="size-3.5" strokeWidth={1.5} />
                    )}
                    {r.label}
                  </li>
                ))}
              </ul>
            )}
            {mode === "up" &&
              pwField(
                "confirm",
                "Nhập lại mật khẩu",
                confirm,
                setConfirm,
                showPw2,
                () => setShowPw2((v) => !v),
                "new-password",
              )}
            {serverErr && serverErr.field !== "email" && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-sm font-medium text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
                {serverErr.message}
              </div>
            )}
            <Button
              type="submit"
              variant="luxury"
              disabled={loading}
              className="h-11 w-full rounded-xl text-sm font-semibold"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {mode === "in" ? "Đăng nhập" : "Tạo tài khoản"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
