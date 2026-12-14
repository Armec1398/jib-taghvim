import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from "react-native";
import { toJalaali } from "jalaali-js";
import { faNum, faDate } from "./theme";
import { withApi, confirmDel } from "./ui";
import { api } from "./api";
import { todayJalali, jalaliMonthLengthJy, monthStartOffset, jalaliToGreg, faJMonth, faJFull, expandIncomes } from "./jdate";

const WD = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

function relDay(greg, todayGregStr) {
  const a = new Date(todayGregStr + "T00:00:00");
  const b = new Date(greg + "T00:00:00");
  const d = Math.round((b - a) / 86400000);
  if (d === 0) return "امروز";
  if (d === 1) return "فردا";
  if (d === -1) return "دیروز";
  if (d > 1) return `${faNum(d)} روز دیگر`;
  return `${faNum(-d)} روز پیش`;
}

export default function CalTab({ T, styles, data, reload, loading }) {
  const today = useMemo(() => todayJalali(), []);
  const [jy, setJy] = useState(today.jy);
  const [jm, setJm] = useState(today.jm);
  const [sel, setSel] = useState(null);
  const todayStr = useMemo(() => jalaliToGreg(today.jy, today.jm, today.jd), [today]);

  const dim = jalaliMonthLengthJy(jy, jm);
  const offset = monthStartOffset(jy, jm);
  const occ = useMemo(() => expandIncomes(data.incomes, jy, jm), [data.incomes, jy, jm]);

  const byDate = useMemo(() => {
    const m = {};
    const put = (g, k, it) => { m[g] = m[g] || { inst: [], inc: [], exp: [] }; m[g][k].push(it); };
    for (const it of data.installments || []) if (it.due_date) put(it.due_date, "inst", it);
    for (const { date, item } of occ) put(date, "inc", item);
    for (const it of data.expenses || []) if (it.date) put(it.date, "exp", it);
    return m;
  }, [data.installments, occ, data.expenses]);

  const selItems = sel ? byDate[sel] || { inst: [], inc: [], exp: [] } : null;
  const selJ = sel ? (() => { const [y, mo, d] = sel.split("-").map(Number); const j = toJalaali(new Date(y, mo - 1, d)); return faJFull(j.jy, j.jm, j.jd); })() : null;

  const toggleInst = (it) => withApi(() => api.updateInstallment(it.id, { status: it.status === "paid" ? "pending" : "paid" }), reload);
  const delInst = (it) => confirmDel("حذف قسط", `"${it.title}" حذف شود؟`, () => withApi(() => api.deleteInstallment(it.id), reload));

  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);
  const isToday = (d) => jy === today.jy && jm === today.jm && d === today.jd;

  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <View style={[styles.card, { flexDirection: "row", direction: "rtl", justifyContent: "space-between", alignItems: "center" }]}>
        <TouchableOpacity onPress={() => { const n = jm === 1 ? [jy - 1, 12] : [jy, jm - 1]; setJy(n[0]); setJm(n[1]); }} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} style={{ minWidth: 48, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={[styles.font, { fontSize: 26, color: T.gilasi }]}>›</Text>
        </TouchableOpacity>
        <Text style={[styles.cardTitle, { fontSize: 18 }]}>{faJMonth(jm)} {String(jy)}</Text>
        <TouchableOpacity onPress={() => { const n = jm === 12 ? [jy + 1, 1] : [jy, jm + 1]; setJy(n[0]); setJm(n[1]); }} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} style={{ minWidth: 48, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={[styles.font, { fontSize: 26, color: T.gilasi }]}>‹</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.calGrid}>
        {WD.map((w) => (
          <View key={w} style={{ width: "14.28%", alignItems: "center", paddingVertical: 4 }}>
            <Text style={styles.calNumHead}>{w}</Text>
          </View>
        ))}
        {cells.map((d, idx) => {
          if (d === null) return <View key={"b" + idx} style={styles.calCell} />;
          const g = jalaliToGreg(jy, jm, d);
          const e = byDate[g];
          const hasUnpaid = e && e.inst.some((x) => x.status !== "paid");
          const hasPaid = e && e.inst.some((x) => x.status === "paid");
          const hasInc = e && e.inc.length > 0;
          const hasExp = e && e.exp.length > 0;
          const count = e ? e.inst.length + e.inc.length + e.exp.length : 0;
          return (
            <TouchableOpacity key={d} onPress={() => setSel(g)}
              style={[styles.calCell, sel === g && styles.calCellSel, isToday(d) && styles.calCellToday]}>
              <Text style={[styles.calNum, sel === g && styles.calCellSelTxt]}>{faNum(d)}</Text>
              {count > 0 && (
                <View style={styles.calDots}>
                  {hasUnpaid && <View style={[styles.calDot, { backgroundColor: T.gilasi }]} />}
                  {hasPaid && <View style={[styles.calDot, { backgroundColor: T.success }]} />}
                  {hasInc && <View style={[styles.calDot, { backgroundColor: "#2E86C1" }]} />}
                  {hasExp && <View style={[styles.calDot, { backgroundColor: T.warning }]} />}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", direction: "rtl", gap: 12, marginTop: 10, paddingHorizontal: 4, flexWrap: "wrap" }}>
        <Text style={styles.font}>🔴 قسط</Text>
        <Text style={styles.font}>🟢 درآمد</Text>
        <Text style={styles.font}>🟠 خرج</Text>
      </View>

      {selItems && (
        <View style={[styles.sumCard, { marginTop: 8 }]}>
          <Text style={styles.sumTitle}>رویدادهای {selJ}</Text>
          {selItems.inst.length === 0 && selItems.inc.length === 0 && selItems.exp.length === 0 && (
            <Text style={[styles.font, { textAlign: "right", alignSelf: "flex-start" }]}>چیزی برای این روز نیست.</Text>
          )}
          {selItems.inst.map((it) => (
            <View key={"i" + it.id} style={styles.sumRow}>
              <Text style={{ fontSize: 24 }}>🧾</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>قسط {it.title}</Text>
                <Text style={styles.cardSub}>{it.method || "—"} • {relDay(it.due_date, todayStr)}</Text>
              </View>
              <Text style={styles.fontBold}>{faNum(it.amount)} تومان</Text>
              <TouchableOpacity onPress={() => toggleInst(it)} style={styles.miniBtn}><Text style={styles.miniTxt}>{it.status === "paid" ? "✅" : "⬜"}</Text></TouchableOpacity>
            </View>
          ))}
          {selItems.exp.map((it) => (
            <View key={"e" + it.id} style={styles.sumRow}>
              <Text style={{ fontSize: 24 }}>💍</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSub}>{it.group_name || "خرج"} • {relDay(it.date, todayStr)}</Text>
              </View>
              <Text style={styles.fontBold}>{faNum(it.amount)} تومان</Text>
            </View>
          ))}
          {selItems.inc.map((it) => (
            <View key={"n" + it.id} style={styles.sumRow}>
              <Text style={{ fontSize: 24 }}>💰</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSub}>درآمد{it.repeat === "monthly" ? " ماهانه" : ""}</Text>
              </View>
              <Text style={[styles.fontBold, { color: T.success }]}>{faNum(it.amount)} تومان</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
