import { StyleSheet } from "react-native";
import { toJalaali } from "jalaali-js";

// پالت طرح: صورتی پاستیلی + زرشکی + طلایی
export const COLORS = {
  shiri: "#FDEDF2",
  pastel: "#FBDCE5",
  rose: "#E79FB2",
  gilasi: "#8E2148",
  zershki: "#5C0F28",
  white: "#FFFFFF",
  card: "#FFFFFF",
  cardPink: "#F9DEE6",
  text: "#4A1E2E",
  muted: "#B9838F",
  border: "#F3D3DD",
  gold: "#C9A24B",
  success: "#2E9E6B",
  warning: "#D98E04",
  danger: "#C0392B",
  gray: "#C4B2B8",
  tabbar: "#FFFFFF",
};

export const DARK = {
  shiri: "#191116",
  pastel: "#3A2530",
  rose: "#B76E85",
  gilasi: "#E0607F",
  zershki: "#2A1219",
  white: "#241A20",
  card: "#241A20",
  cardPink: "#33222B",
  text: "#F9E9EF",
  muted: "#C49AAB",
  border: "#402C36",
  gold: "#D4AF5A",
  success: "#4CC9B6",
  warning: "#E5A83B",
  danger: "#E0607E",
  gray: "#8A757E",
  tabbar: "#241A20",
};

export const PRIORITY = {
  essential: { key: "essential", label: "ضروری", color: "#8E2148", bg: "#FBDCE5" },
  normal: { key: "normal", label: "مهم", color: "#9A5B3C", bg: "#FFEEDD" },
  unimportant: { key: "unimportant", label: "عادی", color: "#8A8A8A", bg: "#F1F1F1" },
};

export const STATUS = {
  not_bought: { key: "not_bought", label: "خرید نشده", color: "#8A8A8A", bg: "#F1F1F1" },
  buying: { key: "buying", label: "در حال خرید", color: "#B7791F", bg: "#FFF3D6" },
  bought: { key: "bought", label: "خرید شده", color: "#1B7A6E", bg: "#D9F2EE" },
};

export const PAY_METHOD = {
  cash: { key: "cash", label: "نقد" },
  check: { key: "check", label: "چکی" },
  snapppay: { key: "snapppay", label: "اسنپ‌پی" },
  digipay: { key: "digipay", label: "دیجی‌پی" },
};

export const KIND_LABELS = {
  gold: "طلا",
  coin: "سکه",
  dollar: "دلار",
  toman: "تومان",
  loan: "وام",
  other: "سایر",
};

// واحدهای هر نوع دارایی (ضریب تبدیل به واحد پایه برای ارزش‌گذاری)
export const KIND_UNITS = {
  gold: [{ v: "gram", l: "گرم", k: 1 }, { v: "mesghal", l: "مثقال", k: 4.608 }, { v: "soot", l: "سوت", k: 0.001 }],
  coin: [{ v: "full", l: "تمام", k: 1 }, { v: "half", l: "نیم", k: 1 }, { v: "quarter", l: "ربع", k: 1 }],
  dollar: [{ v: "usd", l: "دلار", k: 1 }, { v: "usdt", l: "تتر", k: 1 }],
  toman: [{ v: "toman", l: "تومان", k: 1 }],
  loan: [{ v: "toman", l: "تومان", k: 1 }],
  other: [{ v: "item", l: "عدد", k: 1 }],
};
export const unitLabel = (kind, unit) => (KIND_UNITS[kind] || []).find((u) => u.v === unit)?.l || unit || "";
export const unitFactor = (kind, unit) => (KIND_UNITS[kind] || []).find((u) => u.v === unit)?.k ?? 1;

export const KIND_ICON = { gold: "🥇", coin: "🪙", dollar: "💵", toman: "💵", loan: "🏛️", other: "📦" };

export const JMONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

export const faNum = (n) => {
  if (n === null || n === undefined || isNaN(n)) return "۰";
  return Number(n).toLocaleString("fa-IR");
};

// ارقام فارسی بدون جداکننده هزارگان (برای روز و سال تاریخ)
export const faDigits = (n) => {
  if (n === null || n === undefined || isNaN(n)) return "۰";
  return String(Math.trunc(Number(n))).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
};

// مبلغ + تومان با ایزوله راست‌به‌چپ تا ترتیب در همه گوشی‌ها درست بماند
export const faToman = (n) => String.fromCharCode(0x2067) + faNum(n) + " تومان" + String.fromCharCode(0x2069);

export const parsePrice = (s) => {
  if (typeof s === "number") return s;
  if (!s) return 0;
  const en = String(s).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[^0-9]/g, "");
  return en ? parseInt(en, 10) : 0;
};

export const faDate = (greg) => {
  if (!greg) return "—";
  try {
    const [y, m, d] = greg.split("-").map(Number);
    const j = toJalaali(new Date(y, m - 1, d));
    return `${faDigits(j.jd)} ${JMONTHS[j.jm - 1]} ${faDigits(j.jy)}`;
  } catch {
    return greg;
  }
};

export const faMonthYear = (jy, jm) => `${JMONTHS[jm - 1]} ${faDigits(jy)}`;

export const makeStyles = (C) => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.shiri, direction: "rtl", writingDirection: "rtl" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: C.shiri },
  font: { fontFamily: "Vazirmatn_400Regular", color: C.text, textAlign: "right", writingDirection: "rtl" },
  fontBold: { fontFamily: "Vazirmatn_700Bold", color: C.text, textAlign: "right", writingDirection: "rtl" },
  syncBar: { backgroundColor: C.pastel, paddingVertical: 4, alignItems: "center" },
  syncTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 11, color: C.gilasi, textAlign: "center", writingDirection: "rtl" },
  header: { backgroundColor: C.shiri, paddingTop: 50, paddingBottom: 8, paddingHorizontal: 16 },
  headerRow: { flexDirection: "row", direction: "rtl", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: "Vazirmatn_700Bold", color: C.text, fontSize: 19, textAlign: "right", writingDirection: "rtl", alignSelf: "flex-start" },
  hbtn: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  hbtnTxt: { color: C.text, fontFamily: "Vazirmatn_500Medium", fontSize: 16, textAlign: "center", writingDirection: "rtl" },
  search: { backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginTop: 12, fontFamily: "Vazirmatn_400Regular", textAlign: "right", color: C.text, borderWidth: 1, borderColor: C.border },
  financeStrip: { flexDirection: "row", direction: "rtl", marginTop: 8 },
  financeTxt: { color: C.muted, fontFamily: "Vazirmatn_500Medium", fontSize: 12 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  cardRow: { flexDirection: "row", direction: "rtl", alignItems: "center", gap: 8 },
  cardTitle: { fontFamily: "Vazirmatn_700Bold", color: C.text, fontSize: 16, textAlign: "right", writingDirection: "rtl", alignSelf: "flex-start" },
  cardSub: { fontFamily: "Vazirmatn_400Regular", color: C.muted, fontSize: 12, textAlign: "right", writingDirection: "rtl", marginTop: 2, alignSelf: "flex-start" },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.gilasi },
  arrow: { color: C.muted, fontSize: 22 },
  miniBtn: { padding: 6 },
  miniTxt: { fontSize: 16, color: C.text },
  itemCard: { backgroundColor: C.card, borderRadius: 20, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border, flexDirection: "row", direction: "rtl", gap: 10, alignItems: "center" },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  thumbEmpty: { backgroundColor: C.pastel, alignItems: "center", justifyContent: "center" },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 11, textAlign: "center", writingDirection: "rtl" },
  filters: { flexDirection: "row", direction: "rtl", justifyContent: "flex-start", gap: 6, padding: 12, paddingBottom: 0, flexWrap: "wrap" },
  chip: { borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: C.gilasi, borderColor: C.gilasi },
  chipTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 12, color: C.text, textAlign: "center", writingDirection: "rtl" },
  chipTxtOn: { color: "#fff" },
  fab: { position: "absolute", bottom: 96, left: 22, right: 22, height: 54, borderRadius: 27, backgroundColor: C.gilasi, alignItems: "center", justifyContent: "center", elevation: 4 },
  fabTxt: { color: "#fff", fontFamily: "Vazirmatn_700Bold", fontSize: 15, textAlign: "center", writingDirection: "rtl" },
  modalBg: { flex: 1, backgroundColor: "rgba(60,10,25,.45)", justifyContent: "flex-end" },
  modal: { backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, direction: "rtl" },
  modalTitle: { fontFamily: "Vazirmatn_700Bold", fontSize: 17, color: C.text, textAlign: "right", writingDirection: "rtl", marginBottom: 10, alignSelf: "flex-start" },
  lbl: { fontFamily: "Vazirmatn_500Medium", color: C.text, textAlign: "right", writingDirection: "rtl", alignSelf: "flex-start", marginTop: 10, marginBottom: 4, fontSize: 13 },
  input: { backgroundColor: C.shiri, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontFamily: "Vazirmatn_400Regular", textAlign: "right", writingDirection: "rtl", color: C.text, width: "100%" },
  modalRow: { flexDirection: "row", direction: "rtl", gap: 8, marginTop: 16 },
  btnMain: { backgroundColor: C.gilasi, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", minHeight: 48 },
  btnMainTxt: { color: "#fff", fontFamily: "Vazirmatn_700Bold", fontSize: 15, textAlign: "center", writingDirection: "rtl" },
  btnGhost: { backgroundColor: C.pastel, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", minHeight: 48 },
  btnGhostTxt: { color: C.gilasi, fontFamily: "Vazirmatn_700Bold", textAlign: "center", writingDirection: "rtl" },
  sumCard: { backgroundColor: C.card, borderRadius: 20, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  sumTitle: { fontFamily: "Vazirmatn_700Bold", color: C.text, textAlign: "right", writingDirection: "rtl", marginBottom: 8, fontSize: 15, alignSelf: "flex-start" },
  sumRow: { flexDirection: "row", direction: "rtl", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
  progressBg: { height: 8, backgroundColor: C.border, borderRadius: 4, marginVertical: 6, overflow: "hidden" },
  progressFg: { height: 8, backgroundColor: C.gilasi },
  tabbar: { flexDirection: "row", direction: "rtl", backgroundColor: C.tabbar, borderTopWidth: 1, borderTopColor: C.border, paddingBottom: 20, paddingTop: 8 },
  tabBtn: { flex: 1, alignItems: "center", paddingVertical: 4 },
  tabTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 11, color: C.muted, marginTop: 2, textAlign: "center", writingDirection: "rtl" },
  tabTxtOn: { color: C.gilasi, fontFamily: "Vazirmatn_700Bold" },
  budgetCard: { backgroundColor: "#8E2148", borderRadius: 24, padding: 18, marginBottom: 12 },
  budgetTxt: { color: "#fff", fontFamily: "Vazirmatn_500Medium", fontSize: 13, textAlign: "center", writingDirection: "rtl" },
  budgetNum: { color: "#fff", fontFamily: "Vazirmatn_700Bold", fontSize: 24, textAlign: "center", writingDirection: "rtl", marginTop: 2 },
  budgetBar: { height: 8, backgroundColor: "rgba(255,255,255,.3)", borderRadius: 4, marginTop: 10, overflow: "hidden" },
  budgetFg: { height: 8, backgroundColor: "#fff" },
  miniGrid: { flexDirection: "row", direction: "rtl", flexWrap: "wrap", gap: 10, marginBottom: 12 },
  miniCard: { width: "48%", backgroundColor: C.cardPink, borderRadius: 20, padding: 12, alignItems: "center", borderWidth: 1, borderColor: C.border },
  miniNum: { fontFamily: "Vazirmatn_700Bold", fontSize: 15, color: C.text, marginTop: 4, textAlign: "center", writingDirection: "rtl" },
  miniLbl: { fontFamily: "Vazirmatn_400Regular", fontSize: 11, color: C.muted, marginTop: 2, textAlign: "center", writingDirection: "rtl" },
  calGrid: { flexDirection: "row", direction: "rtl", flexWrap: "wrap", backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 6 },
  calCell: { width: "14.28%", height: 50, alignItems: "center", justifyContent: "center", borderRadius: 12, paddingVertical: 0 },
  calCellSel: { backgroundColor: C.gilasi },
  calCellSelTxt: { color: "#fff" },
  calCellToday: { borderWidth: 1.5, borderColor: C.gilasi },
  calNum: { fontFamily: "Vazirmatn_500Medium", fontSize: 13, lineHeight: 20, color: C.text, textAlign: "center", writingDirection: "rtl", textAlignVertical: "center", includeFontPadding: false, width: "100%" },
  calNumDim: { color: C.gray },
  calNumHead: { fontFamily: "Vazirmatn_700Bold", fontSize: 11, color: C.muted, textAlign: "center", writingDirection: "rtl" },
  calDots: { flexDirection: "row", direction: "rtl", gap: 2, marginTop: 2, minHeight: 6, alignItems: "center" },
  calDot: { width: 6, height: 6, borderRadius: 3 },
  gridWrap: { flexDirection: "row", direction: "rtl", flexWrap: "wrap", gap: 10, padding: 14 },
  gridCard: { width: "48%", backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 10, alignItems: "center" },
  gridImg: { width: "100%", height: 110, borderRadius: 14, backgroundColor: C.pastel },
  gridImgEmpty: { alignItems: "center", justifyContent: "center" },
  avatarBox: { width: 96, height: 96, borderRadius: 48, backgroundColor: C.pastel, alignItems: "center", justifyContent: "center", alignSelf: "center", marginTop: 10, borderWidth: 2, borderColor: C.rose, overflow: "hidden" },
  profRow: { flexDirection: "row", direction: "rtl", alignItems: "center", justifyContent: "space-between", backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 10 },
  splashTitle: { fontFamily: "Vazirmatn_700Bold", fontSize: 30, color: C.gilasi, textAlign: "center", writingDirection: "rtl", marginTop: 12 },
  splashSub: { fontFamily: "Vazirmatn_400Regular", fontSize: 14, color: C.muted, textAlign: "center", writingDirection: "rtl", marginTop: 6 },
  weekStrip: { backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border, paddingVertical: 10, marginTop: 10, direction: "rtl" },
  dayCell: { alignItems: "center", justifyContent: "center", borderRadius: 14, paddingVertical: 6 },
  dayCellSel: { backgroundColor: C.gilasi },
  legendRow: { flexDirection: "row", direction: "rtl", gap: 10, paddingHorizontal: 6, marginTop: 8, flexWrap: "wrap" },
  monthBox: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingVertical: 10, alignItems: "center", marginTop: 10 },
});
