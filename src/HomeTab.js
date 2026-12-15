import React, { useMemo, useRef, useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Switch, Alert } from "react-native";
import { faNum, faToman, faMonthYear, faDate } from "./theme";
import { toJalaali } from "jalaali-js";
import { todayJalali, gregToJalali, jalaliToGreg, addDaysGreg, diffDaysGreg, addMonthsGreg, expandIncomes } from "./jdate";
import { assetValue } from "./AssetsTab";
import { getRemCfg, rescheduleAll, requestReminderPermission } from "./notify";
import { ModalShell, NumInput } from "./ui";

const WD_S = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const CELL = 48;

function wdOf(g) {
  return WD_S[(new Date(g + "T00:00:00").getDay() + 1) % 7];
}

export function RemModal({ T, styles, visible, onClose, data, reload }) {
  const [on, setOn] = useState(false);
  const [days, setDays] = useState("2");
  const [hour, setHour] = useState("21");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (visible) getRemCfg().then((c) => { setOn(c.on); setDays(String(c.days)); setHour(String(c.hour)); });
  }, [visible]);
  const save = async () => {
    if (on) {
      const ok = await requestReminderPermission();
      if (!ok) { Alert.alert("خطا", "اجازه نوتیفیکیشن داده نشد."); return; }
    }
    setBusy(true);
    const d = Math.max(0, Math.min(30, parseInt(days, 10) || 0));
    const h = Math.min(23, Math.max(0, parseInt(hour, 10) || 21));
    const r = await rescheduleAll(data, { on, days: d, hour: h }).catch(() => null);
    setBusy(false);
    if (r) {
      Alert.alert("انجام شد", on ? `${faNum(r.scheduled)} یادآور فعال شد.` : "یادآورها خاموش شد.");
      reload();
    } else Alert.alert("خطا", "ذخیره نشد.");
    onClose();
  };
  return (
    <ModalShell styles={styles} visible={visible} onClose={onClose}>
      <Text style={styles.modalTitle}>یادآوری‌ها</Text>
      <View style={styles.sumRow}>
        <Text style={styles.font}>یادآوری قسط / درآمد / خرج</Text>
        <Switch value={on} onValueChange={setOn} trackColor={{ true: T.gilasi }} />
      </View>
      <Text style={styles.lbl}>چند روز زودتر خبر بده؟</Text>
      <NumInput styles={styles} T={T} value={days} onChange={setDays} placeholder="۲" />
      <Text style={styles.lbl}>ساعت (۰ تا ۲۳)</Text>
      <NumInput styles={styles} T={T} value={hour} onChange={setHour} placeholder="۲۱" />
      <View style={styles.modalRow}>
        <TouchableOpacity onPress={save} disabled={busy} style={[styles.btnMain, { flex: 1 }, busy && { opacity: 0.6 }]}><Text style={styles.btnMainTxt}>ذخیره</Text></TouchableOpacity>
        <TouchableOpacity onPress={onClose} style={[styles.btnGhost, { flex: 1 }]}><Text style={styles.btnGhostTxt}>انصراف</Text></TouchableOpacity>
      </View>
    </ModalShell>
  );
}

export default function HomeTab({ T, styles, data, reload, loading, goTab, openMali }) {
  const today = useMemo(() => todayJalali(), []);
  const todayG = useMemo(() => jalaliToGreg(today.jy, today.jm, today.jd), [today]);
  const [anchorOff, setAnchorOff] = useState(0);
  const [sel, setSel] = useState(todayG);
  const scrollRef = useRef(null);

  // قدیمی‌ترین اول (راست‌چین: قدیمی سمت راست)
  const days = useMemo(() => {
    const arr = [];
    for (let i = 30; i >= -30; i--) arr.push(addDaysGreg(todayG, anchorOff - i));
    return arr;
  }, [todayG, anchorOff]);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollTo({ x: 27 * CELL, animated: false }), 120);
    return () => clearTimeout(t);
  }, [anchorOff]);

  const evMap = useMemo(() => {
    const m = {};
    const put = (g, k) => { m[g] = m[g] || { inst: 0, inc: 0, exp: 0, paid: 0 }; m[g][k]++; };
    for (const it of data.installments || []) {
      if (!it.due_date) continue;
      put(it.due_date, "inst");
      if (it.status === "paid") put(it.due_date, "paid");
    }
    const seen = new Set();
    for (let k = -3; k <= 3; k++) {
      const g = addDaysGreg(todayG, k * 30);
      const [y, mo] = g.split("-").map(Number);
      const jj = toJalaali(new Date(y, mo - 1, 1));
      for (const { date } of expandIncomes(data.incomes, jj.jy, jj.jm)) {
        if (!seen.has(date)) { seen.add(date); put(date, "inc"); }
      }
    }
    for (const it of data.expenses || []) if (it.date) put(it.date, "exp");
    return m;
  }, [data, todayG]);

  const m = useMemo(() => {
    const jy = today.jy, jm = today.jm;
    const inMonth = (g) => {
      if (!g) return false;
      const [y, mo, d] = g.split("-").map(Number);
      const j = toJalaali(new Date(y, mo - 1, d));
      return j.jy === jy && j.jm === jm;
    };
    const incOcc = expandIncomes(data.incomes, jy, jm);
    const income = incOcc.reduce((s, o) => s + Number(o.item.amount || 0), 0);
    const expMonth = (data.expenses || []).filter((e) => e.date && inMonth(e.date)).reduce((s, e) => s + Number(e.amount || 0), 0);
    // خریدهای انجام‌شده و اقساط پرداخت‌شده هم بر اساس تاریخ ماه فیلتر می‌شوند؛
    // کالاهای قدیمی بدون تاریخ فعلاً امروز حساب می‌شوند تا کاربر تاریخ درستشان را در ویرایش بزند.
    const shopItems = (data.shop && data.shop.items) || [];
    const shopAmt = (it) => Number(it.paidAmount) || Number(it.price) || 0;
    const shopDate = (it) => it.boughtDate || it.bought_date || todayG;
    const boughtTotal = shopItems.filter((i) => i.status === "bought" && shopAmt(i) > 0 && inMonth(shopDate(i))).reduce((s, i) => s + shopAmt(i), 0);
    const paidInstTotal = (data.installments || []).filter((i) => i.status === "paid" && i.due_date && inMonth(i.due_date)).reduce((s, i) => s + Number(i.amount || 0), 0);
    const instUnpaidMonth = (data.installments || []).filter((i) => i.due_date && inMonth(i.due_date) && i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0);
    const expCard = expMonth + boughtTotal + paidInstTotal;
    const spent = expCard + instUnpaidMonth;
    const left = income - spent;
    const pct = income > 0 ? Math.min(100, Math.round((spent / income) * 100)) : 0;
    const instUnpaid = (data.installments || []).filter((i) => i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0);
    return { income, expMonth: expCard, instMonth: instUnpaidMonth, spent, left, pct, instUnpaid };
  }, [data, today]);

  const assetsTotal = useMemo(() => {
    const prices = data.prices || {};
    return (data.assets || []).reduce((s, a) => s + assetValue(a, prices), 0);
  }, [data.assets, data.prices]);

  const jumpMonth = (n) => {
    const g = addMonthsGreg(sel, n);
    setSel(g);
    setAnchorOff(diffDaysGreg(todayG, g));
  };
  const selJ = (() => { try { return gregToJalali(sel); } catch { return today; } })();

  const selEvents = useMemo(() => {
    let jj;
    try { jj = gregToJalali(sel); } catch { return { inst: [], inc: [], exp: [] }; }
    const occ = expandIncomes(data.incomes, jj.jy, jj.jm).filter((o) => o.date === sel).map((o) => o.item);
    return {
      inst: (data.installments || []).filter((i) => i.due_date === sel),
      inc: occ,
      exp: (data.expenses || []).filter((e) => e.date === sel),
    };
  }, [data, sel]);

  const cards = [
    { k: "assets", icon: "💎", label: "دارایی‌ها", val: faNum(Math.round(assetsTotal / 1000000)) + " میلیون", sub: "تومان", onPress: () => goTab("assets") },
    { k: "inst", icon: "🧾", label: "اقساط باقی‌مانده", val: faNum(Math.round(m.instUnpaid / 1000000)) + " میلیون", sub: "تومان", onPress: () => openMali("inst") },
    { k: "exp", icon: "🛍️", label: "هزینه‌های ماه", val: faNum(Math.round(m.expMonth / 1000000)) + " میلیون", sub: "تومان", onPress: () => openMali("exp") },
    { k: "inc", icon: "💰", label: "درآمد ماهانه", val: faNum(Math.round(m.income / 1000000)) + " میلیون", sub: "تومان", onPress: () => openMali("inc") },
  ];

  const dotFor = (g) => {
    const e = evMap[g];
    if (!e) return <View style={[styles.calDot, { backgroundColor: T.border }]} />;
    return (
      <View style={styles.calDots}>
        {(e.inst - e.paid) > 0 && <View style={[styles.calDot, { backgroundColor: "#C0392B" }]} />}
        {e.inst > 0 && (e.inst - e.paid) === 0 && <View style={[styles.calDot, { backgroundColor: T.success }]} />}
        {e.inc > 0 && <View style={[styles.calDot, { backgroundColor: "#2E86C1" }]} />}
        {e.exp > 0 && <View style={[styles.calDot, { backgroundColor: T.warning }]} />}
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <View style={styles.budgetCard}>
          <Text style={styles.budgetTxt}>مانده بودجه ماهانه</Text>
          <Text style={styles.budgetNum}>{faToman(Math.round(m.left))}</Text>
          <View style={styles.budgetBar}><View style={[styles.budgetFg, { width: `${m.pct}%` }]} /></View>
          <Text style={[styles.budgetTxt, { marginTop: 6 }]}>{faNum(m.pct)}٪ مصرف شده</Text>
        </View>

        <View style={styles.miniGrid}>
          {cards.map((c) => (
            <TouchableOpacity key={c.k} onPress={c.onPress} style={styles.miniCard}>
              <Text style={{ fontSize: 26 }}>{c.icon}</Text>
              <Text style={styles.miniNum}>{c.val}</Text>
              <Text style={styles.miniLbl}>{c.label} ({c.sub})</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sumCard}>
          <Text style={styles.sumTitle}>تقویم مالی</Text>
          <View style={[styles.monthBox, { flexDirection: "row", direction: "rtl", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 8 }]}>
            <TouchableOpacity onPress={() => jumpMonth(-1)} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} style={{ minWidth: 48, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
              <Text style={[styles.font, { fontSize: 26, color: T.gilasi }]}>›</Text>
            </TouchableOpacity>
            <Text style={[styles.cardTitle, { fontSize: 15 }]}>{faMonthYear(selJ.jy, selJ.jm)}</Text>
            <TouchableOpacity onPress={() => jumpMonth(1)} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} style={{ minWidth: 48, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
              <Text style={[styles.font, { fontSize: 26, color: T.gilasi }]}>‹</Text>
            </TouchableOpacity>
          </View>
          <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} removeClippedSubviews={false} key={"w" + anchorOff}
            style={{ direction: "ltr" }}
            contentContainerStyle={{ flexDirection: "row-reverse", direction: "ltr", paddingVertical: 8 }}>
            {days.map((g) => {
              const j = gregToJalali(g);
              const isSel = g === sel;
              const isToday = g === todayG;
              return (
                <TouchableOpacity key={g} onPress={() => setSel(g)} style={[styles.dayCell, { width: CELL }, isSel && styles.dayCellSel, isToday && !isSel && styles.calCellToday]}>
                  <Text style={styles.calNumHead}>{wdOf(g)}</Text>
                  <Text style={[styles.calNum, { fontSize: 15 }, isSel && styles.calCellSelTxt, isToday && !isSel && { color: T.gilasi, fontFamily: "Vazirmatn_700Bold" }]}>{faNum(j.jd)}</Text>
                  {dotFor(g)}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <View style={styles.legendRow}>
            <Text style={styles.font}>🔴 قسط</Text>
            <Text style={styles.font}>🔵 درآمد</Text>
            <Text style={styles.font}>🟠 خرج</Text>
            <Text style={styles.font}>⚪️ بدون رویداد</Text>
          </View>
        </View>

        <View style={styles.sumCard}>
          <Text style={styles.sumTitle}>رویدادهای {faDate(sel)}</Text>
          {selEvents.inst.length === 0 && selEvents.inc.length === 0 && selEvents.exp.length === 0 && (
            <Text style={[styles.font, { textAlign: "right", alignSelf: "flex-start" }]}>چیزی برای این روز نیست.</Text>
          )}
          {selEvents.inst.map((it) => (
            <View key={"hi" + it.id} style={styles.sumRow}>
              <Text style={{ fontSize: 24 }}>🧾</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>قسط {it.title}</Text>
                <Text style={styles.cardSub}>{it.method || "—"} • {it.status === "paid" ? "پرداخت شده" : "پرداخت نشده"}</Text>
              </View>
              <Text style={styles.fontBold}>{faToman(it.amount)}</Text>
            </View>
          ))}
          {selEvents.exp.map((it) => (
            <View key={"he" + it.id} style={styles.sumRow}>
              <Text style={{ fontSize: 24 }}>💍</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSub}>{it.group_name || "خرج"}</Text>
              </View>
              <Text style={styles.fontBold}>{faToman(it.amount)}</Text>
            </View>
          ))}
          {selEvents.inc.map((it) => (
            <View key={"hn" + it.id} style={styles.sumRow}>
              <Text style={{ fontSize: 24 }}>💰</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSub}>درآمد{it.repeat === "monthly" ? " ماهانه" : ""}</Text>
              </View>
              <Text style={[styles.fontBold, { color: T.success }]}>{faToman(it.amount)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
