import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import addBold from "@iconify-icons/solar/add-bold";
import arrowRightLinear from "@iconify-icons/solar/arrow-right-linear";
import billListBold from "@iconify-icons/solar/bill-list-bold";
import book2Bold from "@iconify-icons/solar/book-2-bold";
import closeLinear from "@iconify-icons/solar/close-linear";
import magnifierLinear from "@iconify-icons/solar/magnifier-linear";
import pieChart2Bold from "@iconify-icons/solar/pie-chart-2-bold";
import roundTransferHorizontalBold from "@iconify-icons/solar/round-transfer-horizontal-bold";
import settingsBold from "@iconify-icons/solar/settings-bold";
import shieldCheckBold from "@iconify-icons/solar/shield-check-bold";
import starsMinimalisticBold from "@iconify-icons/solar/stars-minimalistic-bold";
import targetBold from "@iconify-icons/solar/target-bold";
import wallet2Bold from "@iconify-icons/solar/wallet-2-bold";
import walletMoneyBold from "@iconify-icons/solar/wallet-money-bold";
import widget5Bold from "@iconify-icons/solar/widget-5-bold";
import { SolarIcon, type SolarIconData } from "@/components/ui/solar-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, metaFor } from "@/components/finance/Common";
import { SquirrelMascot } from "@/components/mascot/SquirrelMascot";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/guide")({
  head: () => ({
    meta: metaFor(
      "Hướng dẫn sử dụng",
      "Tìm hiểu toàn bộ tính năng và quy trình sử dụng FiGo từ A đến Z.",
    ),
  }),
  component: GuidePage,
});

type GuideGroup = "all" | "start" | "ledger" | "plan" | "ai";

interface GuideModule {
  id: string;
  group: Exclude<GuideGroup, "all">;
  kicker: string;
  title: string;
  summary: string;
  icon: SolarIconData;
  iconBg: string;
  topAccent: string;
  steps: string[];
  tip: string;
  actionLabel: string;
  actionTo?: "/" | "/transactions" | "/budgets" | "/bills" | "/goals" | "/assistant" | "/settings";
  actionTxPreset?: "expense" | "income";
}

const GROUPS: { key: GuideGroup; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "start", label: "Khởi tạo" },
  { key: "ledger", label: "Thu chi & Sổ" },
  { key: "plan", label: "Ngân sách & Hóa đơn" },
  { key: "ai", label: "Mục tiêu, AI & Bảo mật" },
];

const MODULES: GuideModule[] = [
  {
    id: "accounts",
    group: "start",
    kicker: "Bước 01 · Nguồn tiền",
    title: "Thêm ví tiền mặt, ngân hàng & ví điện tử",
    summary:
      "Mỗi giao dịch trong FiGo đều gắn với một tài khoản cụ thể để số dư luôn chính xác tuyệt đối theo từng nguồn tiền.",
    icon: wallet2Bold,
    iconBg: "from-emerald-500 to-teal-600 shadow-emerald-500/35",
    topAccent: "from-transparent via-emerald-400/75 to-transparent",
    steps: [
      "Vào Tài khoản & Cài đặt → mục Tài khoản tiền → bấm nút Thêm.",
      "Chọn loại: Tiền mặt, Ngân hàng, Tiết kiệm hoặc Ví điện tử (nhập tên như Vietcombank, Techcombank, MoMo, ZaloPay... để thẻ tự đổi màu thương hiệu).",
      "Nhập số dư đầu kỳ hiện có (có thể để 0 đ) và bấm Lưu tài khoản.",
      "Bấm biểu tượng Sao chép ngay trên thẻ để lấy nhanh số dư bất cứ lúc nào.",
    ],
    tip: "FiGo là sổ ghi chép cá nhân thuần túy, không liên kết ngân hàng thật nên bảo mật hoàn toàn quyền kiểm soát tiền của bạn.",
    actionLabel: "Mở Cài đặt nguồn tiền",
    actionTo: "/settings",
  },
  {
    id: "quick-tx",
    group: "ledger",
    kicker: "Bước 02 · Nhập liệu nhanh",
    title: "Ghi thu, chi & chuyển quỹ trong 1 chạm",
    summary:
      "Dùng nút + Ghi giao dịch ở thanh bên, thanh dưới màn hình hoặc nút Thêm chi / Thêm thu ngay tại Tổng quan.",
    icon: roundTransferHorizontalBold,
    iconBg: "from-teal-500 to-emerald-600 shadow-teal-500/35",
    topAccent: "from-transparent via-teal-400/75 to-transparent",
    steps: [
      "Chọn tab Chi, Thu hoặc Chuyển quỹ (Chuyển quỹ dùng khi chuyển tiền giữa 2 ví của bạn, không tính nhầm vào tổng chi tiêu).",
      "Nhập số tiền hoặc chạm nhanh các nút +50k, +100k, +200k, +500k, +1tr để cộng dồn.",
      "Chọn tài khoản nguồn, danh mục phù hợp (hoặc bấm Quản lý để tự tạo/sửa/ẩn danh mục riêng) và ghi chú nếu cần.",
      "Đính kèm ảnh hóa đơn từ Thư viện ảnh, Camera hoặc Tệp (hệ thống tự nén nhẹ mượt mà trên cả Android và iPhone).",
    ],
    tip: "Khi thêm khoản chi, FiGo sẽ đối chiếu tức thì với số dư tài khoản và cảnh báo ngay nếu bạn chạm ngưỡng ngân sách tháng.",
    actionLabel: "Thử ghi giao dịch ngay",
    actionTxPreset: "expense",
  },
  {
    id: "dashboard",
    group: "start",
    kicker: "Bước 03 · Tổng quan",
    title: "Đọc biểu đồ Xu hướng, Cơ cấu & Tỷ lệ giữ lại",
    summary:
      "Màn hình Tổng quan gom toàn bộ bức tranh tài chính của bạn theo Ngày, Tuần, Tháng hoặc Năm.",
    icon: pieChart2Bold,
    iconBg: "from-amber-500 to-orange-500 shadow-amber-500/35",
    topAccent: "from-transparent via-amber-400/75 to-transparent",
    steps: [
      "Thẻ xanh đầu trang hiển thị Tổng số dư ghi sổ, Thu/Chi tháng hiện tại và Tỷ lệ giữ lại thu nhập.",
      "Dải Thẻ tài khoản phía dưới hỗ trợ vuốt ngang trên điện thoại và nghiêng ánh sáng 3D khi rê chuột trên máy tính.",
      "Chuyển chế độ Ngày / Tuần / Tháng / Năm và bấm mũi tên trái/phải để xem lại quá khứ hoặc xem chi dự kiến từ hóa đơn tương lai.",
      "Rê chuột vào các lát cắt hoặc từng dòng ở Cơ cấu chi tiêu / thu nhập để soi chi tiết tỷ trọng từng danh mục.",
    ],
    tip: "Ghi ít nhất 1 giao dịch mỗi ngày để duy trì Chuỗi ngày ghi sổ (Streak) cùng Sóc FiGo ở góc trái màn hình.",
    actionLabel: "Về Tổng quan",
    actionTo: "/",
  },
  {
    id: "ledger-export",
    group: "ledger",
    kicker: "Bước 04 · Tra cứu & Báo cáo",
    title: "Tìm kiếm Sổ thu chi & Xuất file Excel / CSV",
    summary:
      "Lọc lại toàn bộ lịch sử thu chi theo từ khóa, loại giao dịch, danh mục hoặc tháng và tải xuống bảng tính chỉ bằng một lần bấm.",
    icon: widget5Bold,
    iconBg: "from-sky-500 to-cyan-600 shadow-sky-500/35",
    topAccent: "from-transparent via-sky-400/75 to-transparent",
    steps: [
      "Mở Sổ thu chi để xem danh sách giao dịch đầy đủ và chọn tab Tất cả / Chi / Thu / Chuyển quỹ.",
      "Gõ từ khóa ghi chú hoặc tên danh mục vào ô tìm kiếm, kết hợp bộ lọc Danh mục và Tháng.",
      "Bấm trực tiếp vào một dòng giao dịch để xem chi tiết, phóng to ảnh hóa đơn đính kèm, hoặc bấm Sửa / Xoá.",
      "Bấm Excel hoặc CSV ở góc phải khung lọc để tải file báo cáo cho đúng danh sách đang lọc.",
    ],
    tip: "Bạn có thể sửa lại bất kỳ giao dịch nào — số dư tài khoản và mọi biểu đồ sẽ tự động cập nhật lại chính xác.",
    actionLabel: "Mở Sổ thu chi",
    actionTo: "/transactions",
  },
  {
    id: "budgets",
    group: "plan",
    kicker: "Bước 05 · Kiểm soát hạn mức",
    title: "Thiết lập Ngân sách & Cảnh báo chi tiêu sớm",
    summary:
      "Đặt trần chi tiêu theo từng danh mục hoặc cho toàn bộ ví để kiểm soát dòng tiền trước khi cuối tháng bị hụt.",
    icon: walletMoneyBold,
    iconBg: "from-emerald-500 to-green-600 shadow-emerald-500/35",
    topAccent: "from-transparent via-emerald-400/75 to-transparent",
    steps: [
      "Vào mục Ngân sách → bấm Thêm hạn mức.",
      "Chọn một danh mục cụ thể (ví dụ Ăn uống, Mua sắm) hoặc chọn Toàn bộ ví.",
      "Nhập số tiền tối đa và chọn áp dụng Lặp lại hàng tháng hoặc Chỉ tháng đang chọn.",
      "Theo dõi thanh tiến độ An toàn, Sắp chạm ngưỡng (từ 80%) và Vượt hạn mức trên từng thẻ.",
    ],
    tip: "Các ngân sách sắp chạm ngưỡng hoặc đã vượt đều được tự động tổng hợp vào Chuông thông báo ở góc trên bên phải.",
    actionLabel: "Mở Ngân sách",
    actionTo: "/budgets",
  },
  {
    id: "bills",
    group: "plan",
    kicker: "Bước 06 · Hóa đơn & Thùng rác",
    title: "Theo dõi Lịch hóa đơn định kỳ & dọn Thùng rác",
    summary:
      "Quản lý tiền điện, nước, nhà trọ, Internet lặp hàng tháng ngay trên lịch trực quan và giữ danh sách luôn gọn sạch.",
    icon: billListBold,
    iconBg: "from-rose-500 to-amber-500 shadow-rose-500/35",
    topAccent: "from-transparent via-rose-400/75 to-transparent",
    steps: [
      "Mở Hóa đơn → bấm vào một ngày bất kỳ trên lịch tháng hoặc bấm Thêm hóa đơn để đặt lịch thanh toán định kỳ.",
      "Khi đã trả tiền kỳ này, bấm ô tích đầu dòng hóa đơn: FiGo tự động ghi nhận khoản chi vào đúng tài khoản và đưa hóa đơn đã xong sang tab Thùng rác.",
      "Nếu lỡ đánh dấu nhầm hoặc muốn giữ lại hóa đơn đã xoá tạm, mở Thùng rác → bấm Hoàn tác & Khôi phục để hoàn lại số dư.",
      "Bấm Dọn sạch thùng rác khi muốn xoá hẳn lịch nhắc các hóa đơn cũ (các giao dịch đã chi trong Sổ thu chi vẫn được bảo toàn).",
    ],
    tip: "Vào Tài khoản & Cài đặt để bật Nhắc hóa đơn qua email trước 3 ngày, 1 ngày và đúng ngày đến hạn.",
    actionLabel: "Mở Hóa đơn",
    actionTo: "/bills",
  },
  {
    id: "goals",
    group: "ai",
    kicker: "Bước 07 · Tích luỹ dài hạn",
    title: "Lập Quỹ mục tiêu tiết kiệm & Nạp quỹ linh hoạt",
    summary:
      "Tạo quỹ dự phòng, mua sắm lớn hoặc du lịch với hạn hoàn thành rõ ràng để FiGo tính giúp mức tích luỹ mỗi tháng.",
    icon: targetBold,
    iconBg: "from-emerald-500 to-teal-500 shadow-emerald-500/35",
    topAccent: "from-transparent via-emerald-400/75 to-transparent",
    steps: [
      "Vào Mục tiêu → bấm Tạo mục tiêu, nhập tên, số tiền cần đạt, ngày dự kiến và tải ảnh minh họa nếu thích.",
      "Quan sát chỉ số Gợi ý góp mỗi tháng tự động tính dựa trên số tiền còn thiếu và thời gian còn lại.",
      "Khi muốn dành tiền vào quỹ, bấm Nạp tiền vào quỹ, dùng nút +100k, +500k, +1tr hoặc Đủ mục tiêu và chọn tài khoản trừ tiền.",
      "Mục tiêu đạt 100% sẽ tự động đánh dấu Đã hoàn thành và Sóc FiGo sẽ chúc mừng bạn.",
    ],
    tip: "Mỗi lần nạp quỹ mục tiêu sẽ được ghi thành một giao dịch minh bạch để số dư tài khoản luôn khớp thực tế.",
    actionLabel: "Mở Mục tiêu",
    actionTo: "/goals",
  },
  {
    id: "assistant",
    group: "ai",
    kicker: "Bước 08 · Cố vấn thông minh",
    title: "Hỏi Trợ lý AI phân tích trực tiếp sổ thu chi",
    summary:
      "Trợ lý AI đọc bản tóm tắt dữ liệu thực tế của bạn (số dư, 2 tháng gần nhất, ngân sách, hóa đơn, mục tiêu) để trả lời sát thực tế.",
    icon: starsMinimalisticBold,
    iconBg: "from-sky-500 to-indigo-600 shadow-sky-500/35",
    topAccent: "from-transparent via-sky-400/75 to-transparent",
    steps: [
      "Vào Trợ lý AI → chạm nhanh một câu hỏi gợi ý hoặc gõ câu hỏi riêng của bạn.",
      "Xem phân tích cụ thể theo số liệu cá nhân và mẹo cân đối chi tiêu phù hợp.",
      "Bấm nút Lịch sử ở góc trên để mở lại các phiên phân tích cũ hoặc bấm Phiên mới để bắt đầu chủ đề khác.",
    ],
    tip: "Càng ghi thu chi và đặt ngân sách đầy đủ, câu trả lời của Trợ lý AI càng chi tiết và chính xác.",
    actionLabel: "Hỏi Trợ lý AI",
    actionTo: "/assistant",
  },
  {
    id: "security",
    group: "ai",
    kicker: "Bước 09 · Bảo mật & Đồng bộ",
    title: "Bảo toàn dữ liệu, Giao diện Sáng/Tối & Sóc FiGo",
    summary:
      "Dữ liệu được tự động đồng bộ ngay khi bạn chỉnh sửa hoặc rời trang, kết hợp phiên đăng nhập riêng theo tab kiểu ngân hàng.",
    icon: shieldCheckBold,
    iconBg: "from-amber-500 to-yellow-600 shadow-amber-500/35",
    topAccent: "from-transparent via-amber-400/75 to-transparent",
    steps: [
      "Mọi thay đổi thu chi, ngân sách, hóa đơn và mục tiêu được tự động lưu và đồng bộ khi chuyển app hay ẩn tab.",
      "Phiên đăng nhập chỉ lưu trong tab hiện tại (đóng tab hoặc đăng xuất sẽ tự động khoá lại an toàn).",
      "Bấm biểu tượng Avatar góc phải trên cùng để xem Thông tin tài khoản, Đổi tên hiển thị, Đổi mật khẩu hoặc bật Giao diện Sáng / Tối.",
      "Chạm vào chú Sóc FiGo ở thanh bên (máy tính) hoặc thanh đầu trang (điện thoại/iPad) để đổi mẹo quản lý tài chính bất cứ lúc nào.",
    ],
    tip: "Nếu dùng trên điện thoại Android hoặc iPhone, bạn có thể chuyển đổi qua lại giữa giao diện Sáng tươi mới và Tối dịu mắt trong Cài đặt.",
    actionLabel: "Mở Cài đặt",
    actionTo: "/settings",
  },
];

function GuidePage() {
  const openTxSheet = useUI((s) => s.openTxSheet);
  const [group, setGroup] = useState<GuideGroup>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    return MODULES.filter((m) => {
      if (group !== "all" && m.group !== group) return false;
      if (!q) return true;
      return (
        m.title.toLocaleLowerCase("vi").includes(q) ||
        m.summary.toLocaleLowerCase("vi").includes(q) ||
        m.tip.toLocaleLowerCase("vi").includes(q) ||
        m.steps.some((s) => s.toLocaleLowerCase("vi").includes(q))
      );
    });
  }, [group, query]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hướng dẫn sử dụng FiGo"
        subtitle="Toàn bộ chức năng và quy trình thao tác chuẩn giúp bạn làm chủ sổ tài chính cá nhân"
        action={
          <Button variant="luxury" onClick={() => openTxSheet()} className="whitespace-nowrap">
            <SolarIcon icon={addBold} className="size-4" /> Ghi giao dịch thử
          </Button>
        }
      />

      {/* Hero Spotlight matching outside-login luxury aura */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="hero-card relative overflow-hidden rounded-2xl p-5 text-white sm:p-7"
      >
        <span
          aria-hidden
          className="animate-aurora pointer-events-none absolute -right-12 -top-14 size-56 rounded-full bg-emerald-200/20 blur-2xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/75 to-transparent"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md">
              <SquirrelMascot mood="encourage" size={50} />
            </div>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-200">
                <SolarIcon icon={book2Bold} className="size-3.5" />
                Cẩm nang FiGo · 9 phân hệ chính
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl [text-wrap:balance]">
                Bắt đầu gọn trong 3 bước: Tạo nguồn tiền · Ghi thu chi · Đặt hạn mức
              </h2>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-emerald-50/90 sm:text-sm">
                FiGo hoạt động như sổ chi tiêu thông minh không liên kết tài khoản ngân hàng thật,
                giúp bạn theo dõi tiền mặt, thẻ, ví điện tử, hóa đơn và mục tiêu tiết kiệm một cách
                an toàn tuyệt đối.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              asChild
              variant="outline"
              className="border-white/30 bg-white/15 text-white backdrop-blur-sm hover:border-white/50 hover:bg-white/25 hover:text-white"
            >
              <Link to="/settings">
                <SolarIcon icon={settingsBold} className="size-4" /> Tạo nguồn tiền
              </Link>
            </Button>
            <Button
              asChild
              className="border border-amber-200/50 bg-white text-emerald-900 shadow-md hover:bg-emerald-50"
            >
              <Link to="/assistant">
                <SolarIcon icon={starsMinimalisticBold} className="size-4 text-emerald-700" /> Hỏi
                Trợ lý AI
              </Link>
            </Button>
          </div>
        </div>
      </motion.section>

      {/* Filter & Search Toolbar */}
      <Panel className="space-y-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-muted/70 p-1">
            {GROUPS.map((g) => {
              const active = group === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGroup(g.key)}
                  className={cn(
                    "tactile relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="guide-group-pill"
                      className="absolute inset-0 -z-10 rounded-lg border border-emerald-500/20 bg-card shadow-xs"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  {g.label}
                </button>
              );
            })}
          </div>
          <div className="relative w-full lg:max-w-xs">
            <SolarIcon
              icon={magnifierLinear}
              className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tính năng (vd: thùng rác, Excel, AI)..."
              className="pl-9 pr-8"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xoá từ khoá tìm hướng dẫn"
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <SolarIcon icon={closeLinear} className="size-4" />
              </button>
            )}
          </div>
        </div>
      </Panel>

      {/* Guide Modules Grid */}
      {filtered.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.22 }}
            >
              <Panel className="flex h-full flex-col justify-between overflow-hidden">
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r",
                    item.topAccent,
                  )}
                />
                <div>
                  <div className="flex items-start gap-3.5">
                    <span
                      className={cn(
                        "flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md ring-1 ring-white/25",
                        item.iconBg,
                      )}
                    >
                      <SolarIcon icon={item.icon} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                        {item.kicker}
                      </p>
                      <h3 className="mt-0.5 text-base font-bold tracking-tight text-foreground">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                    {item.summary}
                  </p>
                  <ol className="mt-4 space-y-2 border-t border-border/70 pt-3.5">
                    {item.steps.map((step, sIdx) => (
                      <li
                        key={sIdx}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground/90 sm:text-[13px]"
                      >
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/12 text-[11px] font-bold tabular-nums text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                          {sIdx + 1}
                        </span>
                        <span className="min-w-0 flex-1">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="mt-4 space-y-3 pt-2">
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-foreground/90">
                    <strong className="font-semibold text-amber-700 dark:text-amber-300">
                      Mẹo nhanh:{" "}
                    </strong>
                    {item.tip}
                  </div>
                  <div className="flex justify-end">
                    {item.actionTxPreset ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (item.actionTxPreset) {
                            openTxSheet({ type: item.actionTxPreset });
                          }
                        }}
                        className="gap-1.5"
                      >
                        {item.actionLabel}{" "}
                        <SolarIcon icon={arrowRightLinear} className="size-3.5" />
                      </Button>
                    ) : (
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <Link to={item.actionTo ?? "/"}>
                          {item.actionLabel}{" "}
                          <SolarIcon icon={arrowRightLinear} className="size-3.5" />
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              </Panel>
            </motion.div>
          ))}
        </div>
      ) : (
        <Panel className="py-12 text-center">
          <p className="text-sm font-semibold text-foreground">
            Không tìm thấy mục hướng dẫn phù hợp
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Thử xoá từ khóa hoặc chọn lại tab Tất cả để xem toàn bộ cẩm nang FiGo.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              setQuery("");
              setGroup("all");
            }}
          >
            Xem tất cả hướng dẫn
          </Button>
        </Panel>
      )}
    </div>
  );
}
