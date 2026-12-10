import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, RefreshControl, Alert, Switch } from "react-native";
import { PAY_METHOD, faNum } from "./theme";
import { authApi, apiErrorFa } from "./api";
import { rescheduleDaily, disableReminders, requestReminderPermission, remindersEnabled, reminderHour } from "./notify";
import { summaryText } from "./summary";

export default function FinanceTab({ T, styles, db, finance, assetsTotal, instUnpaid, expUnpaid, overall, remCfg, setRemCfg, reload, loading, all }) {
  const [hour, setHour] = useState(String(remCfg.hour));
  const [newPass, setNewPass] = useState("");
  const pct = finance.total ? Math.round((finance.paid / finance.total) * 100) : 0;
  const debts = db.items.filter((i) => Number(i.price || 0) - Number(i.paidAmount || 0) > 0);

  const toggleRem = async (v) => {
    if (v) {
      const ok = await requestReminderPermission();
      if (!ok) { Alert.alert("خطا", "اجازه نوتیفیکیشن داده نشد."); return; }
      const h = Math.min(23, Math.max(0, parseInt(hour, 10) || 21));
      await rescheduleDaily(h, summaryText(all.dbState, all.inst, h));
      setRemCfg({ on: true, hour: h });
      setHour(String(h));
      Alert.alert("فعال شد", `هر روز ساعت ${h} یادآوری می‌شوی.`);
    } else {
      await disableReminders();
      setRemCfg({ ...remCfg, on: false });
    }
  };

  const changePass = async () => {
    if (newPass.length < 4) return Alert.alert("خطا", "رمز حداقل ۴ کاراکتر باشد.");
    try {
      await authApi.changePassword(newPass);
      setNewPass("");
      Alert.alert("انجام شد", "رمزت عوض شد.");
    } catch (e) {
      Alert.alert("خطا", apiErrorFa(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <View style={styles.sumCard}>
        <Text style={styles.sumTitle}>وضعیت کلی (تومان)</Text>
        <View style={styles.sumRow}><Text style={styles.font}>ارزش دارایی‌ها</Text><Text style={[styles.fontBold, { color: T.success }]}>{faNum(Math.round(assetsTotal))}</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>مانده خریدها</Text><Text style={styles.fontBold}>{faNum(finance.remain)}</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>مانده اقساط</Text><Text style={styles.fontBold}>{faNum(instUnpaid)}</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>مانده خرج‌ها</Text><Text style={styles.fontBold}>{faNum(expUnpaid)}</Text></View>
        <View style={styles.sumRow}><Text style={[styles.font, { fontFamily: "Vazirmatn_700Bold" }]}>خالص دارایی</Text><Text style={[styles.fontBold, { color: overall >= 0 ? T.success : T.gilasi, fontSize: 16 }]}>{faNum(Math.round(overall))}</Text></View>
      </View>
      <View style={styles.sumCard}>
        <Text style={styles.sumTitle}>خلاصه خریدها — سرور</Text>
        <View style={styles.sumRow}><Text style={styles.font}>جمع کل خریدها</Text><Text style={styles.fontBold}>{faNum(finance.total)}</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>تا الان پرداخت شده</Text><Text style={[styles.fontBold, { color: T.success }]}>{faNum(finance.paid)}</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>مانده / قسط باقی‌مانده</Text><Text style={[styles.fontBold, { color: T.gilasi }]}>{faNum(finance.remain)}</Text></View>
        <View style={styles.progressBg}><View style={[styles.progressFg, { width: `${pct}%` }]} /></View>
        <Text style={styles.font}>{faNum(pct)}٪ پرداخت شده</Text>
      </View>
      <View style={styles.sumCard}>
        <Text style={styles.sumTitle}>تفکیک نحوه خرید</Text>
        {Object.values(PAY_METHOD).map((m) => (
          <View key={m.key} style={styles.sumRow}>
            <Text style={styles.font}>{m.label}</Text>
            <Text style={styles.fontBold}>{faNum(finance.byMethod[m.key] || 0)}</Text>
          </View>
        ))}
      </View>
      <View style={styles.sumCard}>
        <Text style={styles.sumTitle}>یادآور روزانه (روی همین گوشی)</Text>
        <View style={styles.sumRow}>
          <Text style={styles.font}>یادآوری مانده و قسط‌های امروز</Text>
          <Switch value={remCfg.on} onValueChange={toggleRem} trackColor={{ true: T.gilasi }} />
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.font}>ساعت (۰ تا ۲۳)</Text>
          <TextInput value={hour} onChangeText={setHour} keyboardType="numeric" style={[styles.input, { width: 70, textAlign: "center" }]} />
        </View>
        <Text style={[styles.font, { fontSize: 12 }]}>با هر بار همگام‌سازی، متن یادآور با آخرین دیتا به‌روز می‌شود.</Text>
      </View>
      <View style={styles.sumCard}>
        <Text style={styles.sumTitle}>حساب کاربری</Text>
        <Text style={styles.lbl}>رمز جدید (حداقل ۴ کاراکتر)</Text>
        <TextInput value={newPass} onChangeText={setNewPass} secureTextEntry placeholder="رمز جدید"
          style={styles.input} placeholderTextColor={T.muted} />
        <TouchableOpacity onPress={changePass} style={[styles.btnMain, { marginTop: 10 }]}>
          <Text style={styles.btnMainTxt}>تغییر رمز</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.sumCard}>
        <Text style={styles.sumTitle}>اقساط و بدهی‌های خرید ({faNum(debts.length)} قلم)</Text>
        {debts.length === 0 ? <Text style={styles.font}>بدهی نداری!</Text> :
          debts.map((d) => (
            <View key={d.id} style={styles.sumRow}>
              <Text style={[styles.font, { flex: 1 }]}>{d.name}</Text>
              <Text style={styles.fontBold}>{faNum(Number(d.price) - Number(d.paidAmount || 0))}</Text>
            </View>
          ))}
      </View>
    </ScrollView>
  );
}
