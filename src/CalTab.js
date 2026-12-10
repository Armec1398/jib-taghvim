import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from "react-native";
import { faNum, faDate } from "./theme";
import { withApi, confirmDel } from "./ui";
import { api } from "./api";
import { toJalaali } from "jalaali-js";
import { todayJalali, jalaliMonthLengthJy, monthStartOffset, jalaliToGreg, faJMonth, faJFull, expandIncomes } from "./jdate";

const WD = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

export default function CalTab({ T, styles, data, reload, loading }) {
  const today = useMemo(() => todayJalali(), []);
  const [jy, setJy] = useState(today.jy);
  const [jm, setJm] = useState(today.jm);
  const [sel, setSel] = useState(null); // greg YYYY-MM-DD

  const dim = jalaliMonthLengthJy(jy, jm);
  const offset = monthStartOffset(jy, jm);
  const occ = useMemo(() => expandIncomes(data.incomes, jy, jm), [data.incomes, jy, jm]);

  const byDate = useMemo(() => {
    const m = {};
    for (const it of data.installments || []) {
      if (!it.due_date) continue;
      (m[it.due_date] = m[it.due_date] || { inst: [], inc: [] }).inst.push(it);
    }
    for (const { date, item } of occ) {
      (m[date] = m[date] || { inst: [], inc: [] }).inc.push(item);
    }
    return m;
  }, [data.installments, occ]);

  const selGreg = sel || null;
  const selItems = selGreg ? byDate[selGreg] || { inst: [], inc: [] } : null;
  const selJ = selGreg ? (() => { const [y, mo, d] = selGreg.split("-").map(Number); const j = toJalaali(new Date(y, mo - 1, d)); return faJFull(j.jy, j.jm, j.jd); })() : null;

  const toggleInst = (it) => withApi(() => api.updateInstallment(it.id, { status: it.status === "paid" ? "pending" : "paid" }), reload);
  const delInst = (it) => confirmDel("حذف قسط", `"${it.title}" حذف شود؟`, () => withApi(() => api.deleteInstallment(it.id), reload));

  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);

  const isToday = (d) => jy === today.jy && jm === today.jm && d === today.jd;

  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <View style={[styles.card, { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center" }]}>
        <TouchableOpacity onPress={() => { const n = jm === 12 ? [jy + 1, 1] : [jy, jm + 1]; setJy(n[0]); setJm(n[1]); }} style={styles.hbtn}>
          <Text style={[styles.hbtnTxt, { color: T.gilasi }]}>ماه بعد ›</Text>
        </TouchableOpacity>
        <Text style={[styles.cardTitle, { fontSize: 18 }]}>{faJMonth(jm)} {faNum(jy)}</Text>
        <TouchableOpacity onPress={() => { const n = jm === 1 ? [jy - 1, 12] : [jy, jm - 1]; setJy(n[0]); setJm(n[1]); }} style={styles.hbtn}>
          <Text style={[styles.hbtnTxt, { color: T.gilasi }]}>‹ ماه قبل</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={() => { setJy(today.jy); setJm(today.jm); setSel(null); }} style={[styles.btnGhost, { marginBottom: 10 }]}>
        <Text style={styles.btnGhostTxt}>برو به امروز ({faJFull(today.jy, today.jm, today.jd)})</Text>
      </TouchableOpacity>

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
          const hasInst = e && e.inst.length > 0;
          const hasUnpaid = e && e.inst.some((x) => x.status !== "paid");
          const hasInc = e && e.inc.length > 0;
          const count = e ? e.inst.length + e.inc.length : 0;
          return (
            <TouchableOpacity key={d} onPress={() => setSel(g)}
              style={[styles.calCell, selGreg === g && styles.calCellSel, isToday(d) && styles.calCellToday]}>
              <Text style={styles.calNum}>{faNum(d)}</Text>
              {count > 0 && (
                <View style={styles.calDots}>
                  {hasUnpaid && <View style={[styles.calDot, { backgroundColor: T.gilasi }]} />}
                  {hasInst && !hasUnpaid && <View style={[styles.calDot, { backgroundColor: T.success }]} />}
                  {hasInc && <View style={[styles.calDot, { backgroundColor: "#2E86C1" }]} />}
                  {count > 2 && <Text style={[styles.calNum, { fontSize: 9 }]}>+{faNum(count - 2)}</Text>}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ flexDirection: "row-reverse", gap: 12, marginTop: 10, marginBottom: 4, paddingHorizontal: 4 }}>
        <Text style={styles.font}>🔴 قسط پرداخت‌نشده</Text>
        <Text style={styles.font}>🟢 پرداخت‌شده/درآمد</Text>
      </View>

      {selItems && (
        <View style={[styles.sumCard, { marginTop: 8 }]}>
          <Text style={styles.sumTitle}>{selJ}</Text>
          {selItems.inst.length === 0 && selItems.inc.length === 0 && <Text style={styles.font}>چیزی برای این روز نیست.</Text>}
          {selItems.inst.map((it) => (
            <View key={it.id} style={styles.sumRow}>
              <Text style={[styles.font, { flex: 1 }]}>🔴 {it.title} — {faNum(it.amount)} تومان ({it.method || "—"})</Text>
              <TouchableOpacity onPress={() => toggleInst(it)} style={styles.chip}>
                <Text style={styles.chipTxt}>{it.status === "paid" ? "✅ شد" : "پرداخت شد"}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => delInst(it)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
            </View>
          ))}
          {selItems.inc.map((it) => (
            <View key={it.id} style={styles.sumRow}>
              <Text style={[styles.font, { flex: 1 }]}>🟢 {it.title} — {faNum(it.amount)} تومان{it.repeat === "monthly" ? " (ماهانه)" : ""}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
