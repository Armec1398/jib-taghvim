import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, Image, Alert, Switch } from "react-native";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as SecureStore from "expo-secure-store";
import * as DocumentPicker from "expo-document-picker";
import { api, authApi, apiErrorFa } from "./api";
import { withApi, ModalShell } from "./ui";
import { RemModal } from "./HomeTab";
import { bioAvailable, bioEnabled, setBioEnabled, bioAuth } from "./bio";

export default function ProfileTab({ T, styles, username, allData, reloadAll, onLogout, setDark, dark }) {
  const [remOpen, setRemOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [newPass, setNewPass] = useState("");
  const [showAbout, setShowAbout] = useState(false);
  const [busyImp, setBusyImp] = useState(false);
  const [bioOn, setBioOn] = useState(false);
  const [bioCap, setBioCap] = useState(false);

  const openSettings = async () => {
    setBioOn(await bioEnabled());
    setBioCap(await bioAvailable());
    setShowSettings(true);
  };

  const toggleBio = async (v) => {
    if (v) {
      const ok = await bioAuth();
      if (!ok) return;
      await setBioEnabled(true);
      setBioOn(true);
    } else {
      await setBioEnabled(false);
      setBioOn(false);
    }
  };

  const toggleTheme = async () => {
    setDark(!dark);
    await SecureStore.setItemAsync("ash_theme", !dark ? "dark" : "light").catch(() => {});
  };

  const doBackup = async () => {
    try {
      const all = {
        exported_at: new Date().toISOString(),
        user: username,
        state: await api.state(),
        installments: await api.installments(),
        methods: await api.methods(),
        incomes: await api.incomes(),
        assets: await api.assets(),
        expenses: await api.expenses(),
        prices: await api.prices(),
      };
      const path = FileSystem.documentDirectory + "boghche-backup.json";
      await FileSystem.writeAsStringAsync(path, JSON.stringify(all, null, 2));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      else Alert.alert("انجام شد", "فایل بکاپ ساخته شد.");
    } catch {
      Alert.alert("خطا", "بکاپ ناموفق بود.");
    }
  };

  const doImport = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
      if (r.canceled || !r.assets?.[0]?.uri) return;
      const txt = await FileSystem.readAsStringAsync(r.assets[0].uri);
      const j = JSON.parse(txt);
      if (!j || typeof j !== "object" || (!j.state && !j.installments)) {
        Alert.alert("خطا", "فایل بکاپ معتبر نیست.");
        return;
      }
      Alert.alert("بازیابی", "موردی که روی گوشی نیست اضافه می‌شود. ادامه بدهم؟", [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازیابی", onPress: async () => {
            setBusyImp(true);
            try {
              const cur = await api.state();
              const have = new Set([...(cur.categories || []).map((x) => x.id), ...(cur.subs || []).map((x) => x.id), ...(cur.items || []).map((x) => x.id)]);
              let n = 0;
              for (const c of (j.state?.categories || [])) {
                if (have.has(c.id)) continue;
                await api.addCategory(c.name); n++;
              }
              const st2 = await api.state();
              const subHave = new Set((st2.subs || []).map((x) => x.id + "|" + x.name + "|" + x.categoryId));
              for (const s of (j.state?.subs || [])) {
                if ((st2.subs || []).some((x) => x.id === s.id)) continue;
                const catOk = (st2.categories || []).some((x) => x.id === s.categoryId);
                if (!catOk) continue;
                if (subHave.has(s.id + "|" + s.name + "|" + s.categoryId)) continue;
                await api.addSub(s.categoryId, s.name); n++;
              }
              const st3 = await api.state();
              const itemHave = new Set((st3.items || []).map((x) => x.id));
              for (const it of (j.state?.items || [])) {
                if (itemHave.has(it.id)) continue;
                const subOk = (st3.subs || []).some((x) => x.id === it.subId);
                if (!subOk) continue;
                const { id, ...rest } = it;
                await api.addItem({ id, subId: it.subId, name: it.name || "بدون نام", photo: it.photo || null, priority: it.priority || "normal", status: it.status || "not_bought", store: it.store || "", price: Number(it.price || 0), paidAmount: Number(it.paidAmount || 0), payMethod: it.payMethod || "cash", receipt: it.receipt || null, note: it.note || "" });
                n++;
              }
              const curIns = new Set((await api.installments().catch(() => []))?.map?.((x) => x.id) || []);
              for (const it of (j.installments || [])) {
                if (curIns.has(it.id)) continue;
                await api.addInstallment({ id: it.id, title: it.title || "قسط", amount: Number(it.amount || 0), method: it.method || "", due_date: it.due_date, status: it.status || "pending", note: it.note || "" });
                n++;
              }
              const curInc = new Set((await api.incomes().catch(() => []))?.map?.((x) => x.id) || []);
              for (const it of (j.incomes || [])) {
                if (curInc.has(it.id)) continue;
                await api.addIncome({ id: it.id, title: it.title || "درآمد", amount: Number(it.amount || 0), date: it.date, repeat: it.repeat || "none", repeat_until: it.repeat_until || null, note: it.note || "" });
                n++;
              }
              const curEx = new Set((await api.expenses().catch(() => []))?.map?.((x) => x.id) || []);
              for (const it of (j.expenses || [])) {
                if (curEx.has(it.id)) continue;
                await api.addExpense({ id: it.id, title: it.title || "خرج", amount: Number(it.amount || 0), paid_amount: Number(it.paid_amount || 0), group_name: it.group_name || "", note: it.note || "", date: it.date || null });
                n++;
              }
              const curAs = new Set((await api.assets().catch(() => []))?.map?.((x) => x.id) || []);
              for (const it of (j.assets || [])) {
                if (curAs.has(it.id)) continue;
                await api.addAsset({ id: it.id, kind: it.kind || "other", title: it.title || "دارایی", qty: Number(it.qty || 0), unit: it.unit || "", note: it.note || "", value_toman: it.value_toman ?? null });
                n++;
              }
              const curMe = new Set((await api.methods().catch(() => []))?.map?.((x) => x.name) || []);
              for (const m of (j.methods || [])) {
                if (!m.name || curMe.has(m.name)) continue;
                await api.addMethod(m.name); n++;
              }
              await reloadAll();
              Alert.alert("انجام شد", `${n} مورد بازیابی شد.`);
            } catch (e) {
              Alert.alert("خطا", "بازیابی ناقص انجام شد: " + (e.message || ""));
            }
            setBusyImp(false);
          },
        },
      ]);
    } catch {
      Alert.alert("خطا", "خواندن فایل ناموفق بود.");
    }
  };

  const changePass = async () => {
    if (newPass.length < 4) return Alert.alert("خطا", "رمز حداقل ۴ کاراکتر باشد.");
    try {
      await authApi.changePassword(newPass);
      setNewPass("");
      setShowSettings(false);
      Alert.alert("انجام شد", "رمزت عوض شد.");
    } catch (e) {
      Alert.alert("خطا", apiErrorFa(e));
    }
  };

  const Row = ({ icon, label, left, onPress, danger }) => (
    <TouchableOpacity onPress={onPress} style={styles.profRow}>
      <View style={{ flexDirection: "row", direction: "rtl", alignItems: "center", gap: 10 }}>
        <Text style={{ fontSize: 20 }}>{icon}</Text>
        <Text style={[styles.font, { fontSize: 14, color: danger ? T.gilasi : T.text }]}>{label}</Text>
      </View>
      {left || <Text style={styles.arrow}>‹</Text>}
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 }}>
        <View style={{ alignItems: "center", marginBottom: 14 }}>
          <View style={styles.avatarBox}>
            <Image source={require("../assets/icon.png")} style={{ width: 88, height: 88, borderRadius: 44 }} resizeMode="cover" />
          </View>
          <Text style={[styles.fontBold, { fontSize: 18, marginTop: 8 }]}>{username || "خانواده"}</Text>
          <Text style={[styles.font, { color: T.rose }]}>رویاهاتو بساز ♡</Text>
        </View>

        <Row icon="⚙️" label="تنظیمات" onPress={openSettings} />
        <Row icon={dark ? "🌙" : "☀️"} label="تم برنامه"
          left={<Text style={[styles.font, { color: T.muted }]}>{dark ? "تیره" : "روشن"}</Text>}
          onPress={toggleTheme} />
        <Row icon="🔔" label="یادآوری‌ها" onPress={() => setRemOpen(true)} />
        <Row icon="💾" label="پشتیبان‌گیری (خروجی)" onPress={doBackup} />
        <Row icon="📥" label={busyImp ? "در حال بازیابی..." : "بازیابی (ورودی)"} onPress={busyImp ? undefined : doImport} />
        <Row icon="ℹ️" label="درباره ما" onPress={() => setShowAbout(true)} />

        <RemModal T={T} styles={styles} visible={remOpen} onClose={() => setRemOpen(false)} data={allData} reload={reloadAll} />

        <ModalShell styles={styles} visible={showSettings} onClose={() => setShowSettings(false)}>
          <Text style={styles.modalTitle}>تنظیمات</Text>
          <View style={styles.sumRow}>
            <Text style={styles.font}>ورود با اثر انگشت</Text>
            <Switch value={bioOn} onValueChange={toggleBio} trackColor={{ true: T.gilasi }} disabled={!bioCap} />
          </View>
          {!bioCap && <Text style={[styles.font, { fontSize: 12 }]}>اثر انگشت روی این گوشی فعال نیست.</Text>}
          <Text style={styles.lbl}>رمز جدید (حداقل ۴ کاراکتر)</Text>
          <TextInput value={newPass} onChangeText={setNewPass} secureTextEntry placeholder="رمز جدید"
            style={styles.input} placeholderTextColor={T.muted} />
          <TouchableOpacity onPress={changePass} style={[styles.btnMain, { marginTop: 10 }]}>
            <Text style={styles.btnMainTxt}>تغییر رمز</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onLogout} style={[styles.btnMain, { marginTop: 10, backgroundColor: T.danger }]}>
            <Text style={styles.btnMainTxt}>خروج از حساب</Text>
          </TouchableOpacity>
        </ModalShell>

        <ModalShell styles={styles} visible={showAbout} onClose={() => setShowAbout(false)}>
          <Text style={styles.modalTitle}>درباره بقچه</Text>
          <Text style={[styles.font, { textAlign: "right", lineHeight: 26, alignSelf: "flex-start" }]}>
            بقچه — خانه‌ی رویاهامون{"\n"}با برنامه‌ریزی، آینده قشنگ‌تری بسازیم.{"\n\n"}با عشق، برای زندگی بهتر 💗
          </Text>
        </ModalShell>
      </ScrollView>
    </View>
  );
}
