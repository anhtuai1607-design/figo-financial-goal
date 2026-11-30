import airplaneBold from "@iconify-icons/solar/airplane-bold";
import armchairBold from "@iconify-icons/solar/armchair-bold";
import bag4Bold from "@iconify-icons/solar/bag-4-bold";
import bankBold from "@iconify-icons/solar/bank-bold";
import boltBold from "@iconify-icons/solar/bolt-bold";
import book2Bold from "@iconify-icons/solar/book-2-bold";
import boxBold from "@iconify-icons/solar/box-bold";
import busBold from "@iconify-icons/solar/bus-bold";
import carBold from "@iconify-icons/solar/car-bold";
import cardTransferBold from "@iconify-icons/solar/card-transfer-bold";
import cartLarge2Bold from "@iconify-icons/solar/cart-large-2-bold";
import caseMinimalisticBold from "@iconify-icons/solar/case-minimalistic-bold";
import catBold from "@iconify-icons/solar/cat-bold";
import chefHatBold from "@iconify-icons/solar/chef-hat-bold";
import clapperboardPlayBold from "@iconify-icons/solar/clapperboard-play-bold";
import crownBold from "@iconify-icons/solar/crown-bold";
import cupHotBold from "@iconify-icons/solar/cup-hot-bold";
import diplomaBold from "@iconify-icons/solar/diploma-bold";
import dollarMinimalisticBold from "@iconify-icons/solar/dollar-minimalistic-bold";
import dumbbellLargeBold from "@iconify-icons/solar/dumbbell-large-bold";
import gamepadBold from "@iconify-icons/solar/gamepad-bold";
import gasStationBold from "@iconify-icons/solar/gas-station-bold";
import giftBold from "@iconify-icons/solar/gift-bold";
import graphUpBold from "@iconify-icons/solar/graph-up-bold";
import handHeartBold from "@iconify-icons/solar/hand-heart-bold";
import handMoneyBold from "@iconify-icons/solar/hand-money-bold";
import healthBold from "@iconify-icons/solar/health-bold";
import heartPulse2Bold from "@iconify-icons/solar/heart-pulse-2-bold";
import home2Bold from "@iconify-icons/solar/home-2-bold";
import laptopBold from "@iconify-icons/solar/laptop-bold";
import medicalKitBold from "@iconify-icons/solar/medical-kit-bold";
import pillsBold from "@iconify-icons/solar/pills-bold";
import plateBold from "@iconify-icons/solar/plate-bold";
import safeSquareBold from "@iconify-icons/solar/safe-square-bold";
import shieldCheckBold from "@iconify-icons/solar/shield-check-bold";
import shopBold from "@iconify-icons/solar/shop-bold";
import smartphoneBold from "@iconify-icons/solar/smartphone-bold";
import squareAcademicCapBold from "@iconify-icons/solar/square-academic-cap-bold";
import starsMinimalisticBold from "@iconify-icons/solar/stars-minimalistic-bold";
import stethoscopeBold from "@iconify-icons/solar/stethoscope-bold";
import tShirtBold from "@iconify-icons/solar/t-shirt-bold";
import tagBold from "@iconify-icons/solar/tag-bold";
import tvBold from "@iconify-icons/solar/tv-bold";
import userRoundedBold from "@iconify-icons/solar/user-rounded-bold";
import walletMoneyBold from "@iconify-icons/solar/wallet-money-bold";
import waterBold from "@iconify-icons/solar/water-bold";
import wiFiRouterBold from "@iconify-icons/solar/wi-fi-router-bold";
import wrenchBold from "@iconify-icons/solar/wrench-bold";
import type { SolarIconData } from "@/components/ui/solar-icon";
import type { CustomCategory, TransactionType } from "./types";

export interface Category {
  id: string;
  name: string;
  icon: SolarIconData;
  type: TransactionType;
  hue: number; // for per-category colour, oklch hue
}

export const CATEGORIES: Category[] = [
  // Expense
  { id: "an_uong", name: "Ăn uống", icon: plateBold, type: "expense", hue: 35 },
  { id: "ca_phe", name: "Cà phê & Bạn bè", icon: cupHotBold, type: "expense", hue: 55 },
  { id: "dien_nuoc", name: "Tiền điện", icon: boltBold, type: "expense", hue: 75 },
  {
    id: "internet",
    name: "Internet / Điện thoại",
    icon: wiFiRouterBold,
    type: "expense",
    hue: 225,
  },
  { id: "nha_o", name: "Nhà trọ / Thuê nhà", icon: home2Bold, type: "expense", hue: 195 },
  { id: "mua_sam", name: "Mua sắm", icon: bag4Bold, type: "expense", hue: 340 },
  { id: "quan_ao", name: "Quần áo", icon: tShirtBold, type: "expense", hue: 335 },
  { id: "y_te", name: "Y tế / Sức khoẻ", icon: heartPulse2Bold, type: "expense", hue: 10 },
  { id: "the_thao", name: "Thể thao", icon: dumbbellLargeBold, type: "expense", hue: 155 },
  { id: "giao_duc", name: "Giáo dục", icon: squareAcademicCapBold, type: "expense", hue: 255 },
  { id: "di_chuyen", name: "Di chuyển / Grab", icon: busBold, type: "expense", hue: 205 },
  { id: "xang_xe", name: "Xăng xe", icon: gasStationBold, type: "expense", hue: 45 },
  { id: "giai_tri", name: "Giải trí", icon: gamepadBold, type: "expense", hue: 265 },
  { id: "cong_nghe", name: "Công nghệ", icon: smartphoneBold, type: "expense", hue: 215 },
  { id: "qua_tang", name: "Quà tặng / Hiếu hỉ", icon: giftBold, type: "expense", hue: 350 },
  { id: "thu_cung", name: "Thú cưng", icon: catBold, type: "expense", hue: 60 },
  { id: "con_cai", name: "Con cái / Gia đình", icon: userRoundedBold, type: "expense", hue: 330 },
  { id: "du_lich", name: "Du lịch", icon: airplaneBold, type: "expense", hue: 195 },
  { id: "sua_chua", name: "Sửa chữa", icon: wrenchBold, type: "expense", hue: 50 },
  { id: "bao_hiem", name: "Bảo hiểm", icon: shieldCheckBold, type: "expense", hue: 220 },
  { id: "tra_no", name: "Trả nợ / Vay", icon: bankBold, type: "expense", hue: 255 },
  {
    id: "tiet_kiem",
    name: "Tiết kiệm / Mục tiêu",
    icon: safeSquareBold,
    type: "expense",
    hue: 165,
  },
  { id: "nuoc", name: "Tiền nước", icon: waterBold, type: "expense", hue: 205 },
  { id: "truyen_hinh", name: "Truyền hình cáp", icon: tvBold, type: "expense", hue: 260 },
  { id: "sieu_thi", name: "Siêu thị", icon: cartLarge2Bold, type: "expense", hue: 160 },
  { id: "cho", name: "Chợ dân sinh", icon: shopBold, type: "expense", hue: 40 },
  {
    id: "mua_online",
    name: "Mua online (Shopee, Lazada, Tiki)",
    icon: boxBold,
    type: "expense",
    hue: 25,
  },
  { id: "gia_dung", name: "Đồ gia dụng", icon: armchairBold, type: "expense", hue: 65 },
  { id: "nha_hang", name: "Nhà hàng", icon: chefHatBold, type: "expense", hue: 25 },
  { id: "xem_phim", name: "Xem phim", icon: clapperboardPlayBold, type: "expense", hue: 345 },
  { id: "hoc_phi", name: "Học phí", icon: diplomaBold, type: "expense", hue: 250 },
  { id: "sach_vo", name: "Sách vở", icon: book2Bold, type: "expense", hue: 265 },
  { id: "kham_benh", name: "Khám chữa bệnh", icon: stethoscopeBold, type: "expense", hue: 5 },
  { id: "thuoc", name: "Thuốc men", icon: pillsBold, type: "expense", hue: 355 },
  { id: "taxi", name: "Grab / Taxi", icon: carBold, type: "expense", hue: 155 },
  { id: "dau_tu_chi", name: "Đầu tư", icon: graphUpBold, type: "expense", hue: 160 },
  { id: "tu_thien", name: "Từ thiện", icon: handHeartBold, type: "expense", hue: 350 },
  { id: "khac_chi", name: "Chi khác", icon: tagBold, type: "expense", hue: 245 },
  // Income
  { id: "luong", name: "Lương", icon: caseMinimalisticBold, type: "income", hue: 165 },
  { id: "thuong", name: "Thưởng", icon: crownBold, type: "income", hue: 50 },
  { id: "dau_tu", name: "Đầu tư / Lãi", icon: graphUpBold, type: "income", hue: 150 },
  { id: "freelance", name: "Freelance", icon: laptopBold, type: "income", hue: 220 },
  { id: "duoc_tang", name: "Được tặng", icon: handMoneyBold, type: "income", hue: 160 },
  { id: "khac_thu", name: "Thu khác", icon: dollarMinimalisticBold, type: "income", hue: 165 },
  // Transfer
  { id: "transfer", name: "Chuyển khoản", icon: cardTransferBold, type: "transfer", hue: 215 },
];

export const ICON_OPTIONS: Record<string, SolarIconData> = {
  utensils: plateBold,
  coffee: cupHotBold,
  home: home2Bold,
  bag: bag4Bold,
  cart: cartLarge2Bold,
  store: shopBold,
  shirt: tShirtBold,
  heart: medicalKitBold,
  school: squareAcademicCapBold,
  book: book2Bold,
  bus: busBold,
  car: carBold,
  fuel: gasStationBold,
  film: clapperboardPlayBold,
  phone: smartphoneBold,
  laptop: laptopBold,
  gift: giftBold,
  paw: catBold,
  baby: userRoundedBold,
  plane: airplaneBold,
  wrench: wrenchBold,
  piggy: safeSquareBold,
  work: caseMinimalisticBold,
  trend: graphUpBold,
  dumbbell: dumbbellLargeBold,
  wifi: wiFiRouterBold,
  tv: tvBold,
  water: waterBold,
  coins: walletMoneyBold,
  star: starsMinimalisticBold,
};
/** 10 biểu tượng phổ biến cho người dùng chọn khi thêm danh mục. */
export const PICKER_ICONS = [
  "utensils",
  "bag",
  "bus",
  "home",
  "heart",
  "film",
  "school",
  "gift",
  "phone",
  "piggy",
] as const;
export const HUE_OPTIONS = [15, 45, 70, 155, 205, 225, 255, 345];

let custom: Category[] = [];
let hidden = new Set<string>();
export function applyCustomCategories(list: CustomCategory[], hiddenIds: string[] = []) {
  custom = list.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    icon: ICON_OPTIONS[c.icon] ?? CATEGORIES.find((x) => x.id === c.id)?.icon ?? healthBold,
    hue: c.hue,
  }));
  hidden = new Set(hiddenIds);
}

const map = new Map(CATEGORIES.map((c) => [c.id, c]));
const fallbackCategory: Category = {
  id: "khac_chi",
  name: "Chi khác",
  icon: tagBold,
  type: "expense",
  hue: 245,
};

export function getCategory(id: string): Category {
  return custom.find((c) => c.id === id) ?? map.get(id) ?? fallbackCategory;
}

export function categoriesByType(type: TransactionType) {
  const overrides = new Map(custom.map((x) => [x.id, x]));
  const base = CATEGORIES.map((x) => overrides.get(x.id) ?? x);
  const added = custom.filter((x) => !map.has(x.id));
  return [...base, ...added].filter((x) => x.type === type && !hidden.has(x.id));
}

export function categoryColor(id: string, alpha = 1) {
  const c = getCategory(id);
  return `oklch(0.68 0.16 ${c.hue} / ${alpha})`;
}

/** 5 tông màu ngân hàng hiện đại (không viền thô), hài hoà trên nền Sáng & Tối. */
export function categoryToneClass(hue: number) {
  const h = ((hue % 360) + 360) % 360;
  if (h >= 320 || h < 20)
    return "bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-400";
  if (h < 90) return "bg-amber-500/14 text-amber-600 dark:bg-amber-400/15 dark:text-amber-400";
  if (h < 180)
    return "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400";
  if (h < 235) return "bg-sky-500/12 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400";
  return "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400";
}
