import { StyleSheet } from "react-native";
import { toJalaali } from "jalaali-js";

export const COLORS = {
  shiri: "#FFF8F0",
  pastel: "#FFDCE5",
  rose: "#E79FB2",
  gilasi: "#A4133C",
  zershki: "#5C0811",
  white: "#FFFFFF",
  card: "#FFFFFF",
  text: "#3D1A23",
  muted: "#9A6B76",
  border: "#F3C9D4",
  success: "#2A9D8F",
  warning: "#D98E04",
  danger: "#A4133C",
  gray: "#B8B8B8",
  tabbar: "#FFFFFF",
};

export const DARK = {
  shiri: "#141114",
  pastel: "#3A2530",
  rose: "#B76E85",
  gilasi: "#E5486F",
  zershki: "#2A0E14",
  white: "#1E1A1E",
  card: "#1E1A1E",
  text: "#F5EDEF",
  muted: "#B79AA3",
  border: "#3A2E35",
  success: "#4CC9B6",
  warning: "#E5A83B",
  danger: "#E5486F",
  gray: "#8A7A80",
  tabbar: "#1E1A1E",
};

export const PRIORITY = {
  essential: { key: "essential", label: "ضروری", color: "#A4133C", bg: "#FBDCE5" },
  normal: { key: "normal", label: "عادی", color: "#9A5B3C", bg: "#FFEEDD" },
  unimportant: { key: "unimportant", label: "مهم نیست", color: "#8A8A8A", bg: "#F1F1F1" },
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
  gold: "طلا (گرم)",
  coin: "سکه تمام",
  dollar: "دلار",
  toman: "تومان نقد",
  loan: "وام / تسهیلات",
  other: "سایر",
};

export const JMONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

export const faNum = (n) => {
  if (n === null || n === undefined || isNaN(n)) return "۰";
  return Number(n).toLocaleString("fa-IR");
};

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
    return `${faNum(j.jd)} ${JMONTHS[j.jm - 1]} ${faNum(j.jy)}`;
  } catch {
    return greg;
  }
};

export const makeStyles = (C) => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.shiri },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: C.shiri },
  font: { fontFamily: "Vazirmatn_400Regular", color: C.text, textAlign: "right", writingDirection: "rtl" },
  fontBold: { fontFamily: "Vazirmatn_700Bold", color: C.text },
  syncBar: { backgroundColor: C.pastel, paddingVertical: 4, alignItems: "center" },
  syncTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 11, color: C.zershki },
  header: { backgroundColor: C.zershki, paddingTop: 44, paddingBottom: 10, paddingHorizontal: 12, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  headerRow: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: "Vazirmatn_700Bold", color: "#fff", fontSize: 18 },
  hbtn: { backgroundColor: "rgba(255,255,255,.16)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  hbtnTxt: { color: "#fff", fontFamily: "Vazirmatn_500Medium", fontSize: 13 },
  search: { backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginTop: 10, fontFamily: "Vazirmatn_400Regular", textAlign: "right", color: C.text },
  financeStrip: { flexDirection: "row-reverse", marginTop: 8 },
  financeTxt: { color: C.pastel, fontFamily: "Vazirmatn_500Medium", fontSize: 12 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  cardRow: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  cardTitle: { fontFamily: "Vazirmatn_700Bold", color: C.text, fontSize: 16, textAlign: "right" },
  cardSub: { fontFamily: "Vazirmatn_400Regular", color: C.muted, fontSize: 12, textAlign: "right", marginTop: 2 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.gilasi },
  arrow: { color: C.muted, fontSize: 22 },
  miniBtn: { padding: 6 },
  miniTxt: { fontSize: 16 },
  itemCard: { backgroundColor: C.card, borderRadius: 16, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: C.border, flexDirection: "row-reverse", gap: 10, alignItems: "center" },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  thumbEmpty: { backgroundColor: C.pastel, alignItems: "center", justifyContent: "center" },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 11 },
  filters: { flexDirection: "row-reverse", gap: 6, padding: 12, paddingBottom: 0, flexWrap: "wrap" },
  chip: { borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: C.gilasi, borderColor: C.gilasi },
  chipTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 12, color: C.text },
  chipTxtOn: { color: "#fff" },
  fab: { position: "absolute", bottom: 86, left: 22, width: 56, height: 56, borderRadius: 28, backgroundColor: C.gilasi, alignItems: "center", justifyContent: "center", elevation: 4 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,.5)", justifyContent: "flex-end" },
  modal: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
  modalTitle: { fontFamily: "Vazirmatn_700Bold", fontSize: 17, color: C.gilasi, textAlign: "right", marginBottom: 10 },
  lbl: { fontFamily: "Vazirmatn_500Medium", color: C.text, textAlign: "right", marginTop: 10, marginBottom: 4, fontSize: 13 },
  input: { backgroundColor: C.shiri, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontFamily: "Vazirmatn_400Regular", textAlign: "right", color: C.text },
  modalRow: { flexDirection: "row-reverse", gap: 8, marginTop: 16 },
  btnMain: { flex: 1, backgroundColor: C.gilasi, borderRadius: 12, padding: 12, alignItems: "center" },
  btnMainTxt: { color: "#fff", fontFamily: "Vazirmatn_700Bold" },
  btnGhost: { flex: 1, backgroundColor: C.pastel, borderRadius: 12, padding: 12, alignItems: "center" },
  btnGhostTxt: { color: C.zershki, fontFamily: "Vazirmatn_500Medium" },
  sumCard: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  sumTitle: { fontFamily: "Vazirmatn_700Bold", color: C.gilasi, textAlign: "right", marginBottom: 8 },
  sumRow: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  progressBg: { height: 10, backgroundColor: C.border, borderRadius: 5, marginVertical: 8, overflow: "hidden" },
  progressFg: { height: 10, backgroundColor: C.gilasi },
  tabbar: { flexDirection: "row-reverse", backgroundColor: C.tabbar, borderTopWidth: 1, borderTopColor: C.border, paddingBottom: 18, paddingTop: 8 },
  tabBtn: { flex: 1, alignItems: "center", paddingVertical: 6 },
  tabTxt: { fontFamily: "Vazirmatn_500Medium", fontSize: 12, color: C.muted },
  tabTxtOn: { color: C.gilasi, fontFamily: "Vazirmatn_700Bold" },
  tabDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.gilasi, marginTop: 3 },
  calGrid: { flexDirection: "row-reverse", flexWrap: "wrap", backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 6 },
  calCell: { width: "14.28%", aspectRatio: 0.85, alignItems: "center", justifyContent: "center", borderRadius: 10, paddingVertical: 2 },
  calCellSel: { backgroundColor: C.pastel },
  calCellToday: { borderWidth: 1.5, borderColor: C.gilasi },
  calNum: { fontFamily: "Vazirmatn_500Medium", fontSize: 13, color: C.text },
  calNumDim: { color: C.gray },
  calNumHead: { fontFamily: "Vazirmatn_700Bold", fontSize: 11, color: C.muted },
  calDots: { flexDirection: "row-reverse", gap: 2, marginTop: 2, minHeight: 6 },
  calDot: { width: 6, height: 6, borderRadius: 3 },
});
