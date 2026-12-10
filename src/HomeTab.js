import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Modal, TextInput, Switch, Alert } from "react-native";
import { faNum, JMONTHS } from "./theme";
import { toJalaali } from "jalaali-js";
import { todayJalali, jalaliMonthLengthJy, expandIncomes, faJMonth } from "./jdate";
import { rescheduleDaily, disableReminders, requestReminderPermission, remindersEnabled, reminderHour } from "./notify";
import { summaryText } from "./summary";
import { assetValue } from "./AssetsTab";

export default function HomeTab({ T, styles, data, reload, loading, goTab, openMali, onOpenSettings }) {
  const [remModal, setRemModal] = useState(false);
  const [remOn, setRemOn] = useState(false);
  const [remHour, setRemHour] = useState("21");
  const today = useMemo(() => todayJalali(), []);

  const m = useMemo(() => {
    const jy = today.jy, jm = today.jm;
    const dim = jalaliMonthLengthJy(jy, jm);
    const inMonth = (g) => {
      if (!g) return false;
      const [y, mo, d] = g.split("-").map(Number);
      const j = toJalaali(new Date(y, mo - 1, d));
      return j.jy === jy && j.jm === jm;
    };
    const incOcc = expandIncomes(data.incomes, jy, jm);
    const income = incOcc.reduce((s, o) => s + Number(o.item.amount || 0), 0);
    const expMonth = (data.expenses || []).filter((e) => e.date && inMonth(e.date)).reduce((s, e) => s + Number(e.amount || 0), 0);
    const instMonth = (data.installments || []).filter((i) => i.due_date && inMonth(i.due_date)).reduce((s, i) => s + Number(i.amount || 0), 0);
    const spent = expMonth + instMonth;
    const left = income - spent;
    const pct = income > 0 ? Math.min(100, Math.round((spent / income) * 100)) : 0;
    const instUnpaid = (data.installments || []).filter((i) => i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0);
    return { income, expMonth, instMonth, spent, left, pct, instUnpaid };
  }, [data, today]);

  const assetsTotal = useMemo(() => {
    const prices = data.prices || {};
    return (data.assets || []).reduce((s, a) => s + assetValue(a, prices), 0);
  }, [data.assets, data.prices]);

  const openRem = async () => {
    setRemOn(await remindersEnabled());
    setRemHour(String(await reminderHour()));
    setRemModal(true);
  };
  const toggleRem = async (v) => {
    if (v) {
      const ok = await requestReminderPermission();
      if (!ok) { Alert.alert("خطا", "اجازه نوتیفیکیشن داده نشد."); return; }
      const h = Math.min(23, Math.max(0, parseInt(remHour, 10) || 21));
      const st = { categories: data.shop?.categories || [], subs: data.shop?.subs || [], items: data.shop?.items || [] };
      await rescheduleDaily(h, summaryText(st, data.installments || [])).catch(() => {});
      setRemModal(false);
    } else {
      await disableReminders();
      setRemModal(false);
    }
  };

  const cards = [
    { k: "assets", icon: "💎", label: "دارایی‌ها", val: faNum(Math.round(assetsTotal)) + " میلیون", sub: "تومان", onPress: () => goTab("assets") },
    { k: "inst", icon: "🧾", label: "اقساط باقی‌مانده", val: faNum(Math.round(m.instUnpaid / 1000000)) + " میلیون", sub: "تومان", onPress: () => openMali("inst") },
    { k: "exp", icon: "🛍️", label: "هزینه‌های ماه", val: faNum(Math.round(m.expMonth / 1000000)) + " میلیون", sub: "تومان", onPress: () => openMali("exp") },
    { k: "inc", icon: "💰", label: "درآمد ماهانه", val: faNum(Math.round(m.income / 1000000)) + " میلیون", sub: "تومان", onPress: () => openMali("inc") },
  ];

  const dimMini = jalaliMonthLengthJy(today.jy, today.jm);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <View style={styles.budgetCard}>
          <Text style={styles.budgetTxt}>مانده بودجه ماهانه</Text>
          <Text style={styles.budgetNum}>{faNum(Math.round(m.left))} تومان</Text>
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

        <TouchableOpacity onPress={() => goTab("cal")} style={styles.sumCard}>
          <Text style={styles.sumTitle}>تقویم مالی — {faJMonth(today.jm)} {faNum(today.jy)}</Text>
          <View style={{ flexDirection: "row-reverse", flexWrap: "wrap" }}>
            {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((w) => (
              <Text key={w} style={[styles.calNumHead, { width: "14.28%", textAlign: "center" }]}>{w}</Text>
            ))}
            {Array.from({ length: dimMini }, (_, i) => i + 1).map((d) => (
              <Text key={d} style={[styles.calNum, { width: "14.28%", textAlign: "center", paddingVertical: 2, fontFamily: d === today.jd ? "Vazirmatn_700Bold" : "Vazirmatn_400Regular", color: d === today.jd ? T.gilasi : T.text }]}>{faNum(d)}</Text>
            ))}
          </View>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={remModal} transparent animationType="slide">
        <View style={styles.modalBg}><View style={styles.modal}>
          <Text style={styles.modalTitle}>یادآور روزانه</Text>
          <View style={styles.sumRow}>
            <Text style={styles.font}>یادآوری مانده و قسط‌های امروز</Text>
            <Switch value={remOn} onValueChange={toggleRem} trackColor={{ true: T.gilasi }} />
          </View>
          <Text style={styles.lbl}>ساعت (۰ تا ۲۳)</Text>
          <TextInput value={remHour} onChangeText={setRemHour} keyboardType="numeric" style={[styles.input, { width: 80, textAlign: "center" }]} />
          <TouchableOpacity onPress={() => setRemModal(false)} style={[styles.btnGhost, { marginTop: 14 }]}>
            <Text style={styles.btnGhostTxt}>بستن</Text>
          </TouchableOpacity>
        </View></View>
      </Modal>
    </View>
  );
}

export function HomeHeaderBell({ T, styles, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.hbtn}>
      <Text style={styles.hbtnTxt}>🔔</Text>
    </TouchableOpacity>
  );
}
