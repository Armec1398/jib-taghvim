import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, Switch, Modal, Share } from "react-native";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as SecureStore from "expo-secure-store";
import { api, authApi, apiErrorFa, clearCreds } from "./api";
import { rescheduleDaily, disableReminders, requestReminderPermission, remindersEnabled, reminderHour } from "./notify";

export default function ProfileTab({ T, styles, username, reloadAll, onLogout, setDark, dark }) {
  const [remOn, setRemOn] = useState(false);
  const [remHour, setRemHour] = useState("21");
  const [showSettings, setShowSettings] = useState(false);
  const [newPass, setNewPass] = useState("");
  const [showAbout, setShowAbout] = useState(false);

  React.useEffect(() => {
    (async () => {
      setRemOn(await remindersEnabled());
      setRemHour(String(await reminderHour()));
    })();
  }, []);

  const toggleTheme = async () => {
    setDark(!dark);
    await SecureStore.setItemAsync("ash_theme", !dark ? "dark" : "light").catch(() => {});
  };

  const toggleRem = async (v) => {
    if (v) {
      const ok = await requestReminderPermission();
      if (!ok) { Alert.alert("خطا", "اجازه نوتیفیکیشن داده نشد."); return false; }
      const h = Math.min(23, Math.max(0, parseInt(remHour, 10) || 21));
      setRemHour(String(h));
      const st = await api.state().catch(() => null);
      const shop = st ? { categories: st.categories || [], subs: st.subs || [], items: st.items || [] } : { categories: [], subs: [], items: [] };
      const inst = await api.installments().catch(() => []);
      const { summaryText } = await import("./summary");
      await rescheduleDaily(h, summaryText(shop, inst || [])).catch(() => {});
      setRemOn(true);
    } else {
      await disableReminders();
      setRemOn(false);
    }
    return true;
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
      const path = FileSystem.documentDirectory + "ashiane-backup.json";
      await FileSystem.writeAsStringAsync(path, JSON.stringify(all, null, 2));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      else Alert.alert("انجام شد", "فایل بکاپ ساخته شد.");
    } catch {
      Alert.alert("خطا", "بکاپ ناموفق بود.");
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

  const shareApp = async () => {
    try {
      await Share.share({ message: "اپ آشیانه — مدیریت خرید جهیزیه و مالی خانواده 💗" });
    } catch {}
  };

  const Row = ({ icon, label, left, onPress, danger }) => (
    <TouchableOpacity onPress={onPress} style={styles.profRow}>
      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 10 }}>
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
            <Text style={{ fontSize: 14, marginBottom: -10 }}>👑</Text>
            <Text style={{ fontSize: 46 }}>👩</Text>
          </View>
          <Text style={[styles.fontBold, { fontSize: 18, marginTop: 8 }]}>{username || "خانواده"}</Text>
          <Text style={[styles.font, { color: T.rose }]}>رویاهاتو بساز ♡</Text>
        </View>

        <Row icon="⚙️" label="تنظیمات" onPress={() => setShowSettings(true)} />
        <Row icon={dark ? "🌙" : "☀️"} label="تم برنامه"
          left={<Text style={[styles.font, { color: T.muted }]}>{dark ? "تیره" : "روشن"}</Text>}
          onPress={toggleTheme} />
        <Row icon="🔔" label="یادآوری‌ها"
          left={<Switch value={remOn} onValueChange={toggleRem} trackColor={{ true: T.gilasi }} />}
          onPress={() => toggleRem(!remOn)} />
        <Row icon="💾" label="پشتیبان‌گیری" onPress={doBackup} />
        <Row icon="ℹ️" label="درباره ما" onPress={() => setShowAbout(true)} />
        <Row icon="💬" label="تماس با پشتیبانی" onPress={shareApp} />

        <Modal visible={showSettings} transparent animationType="slide">
          <View style={styles.modalBg}><View style={styles.modal}>
            <Text style={styles.modalTitle}>تنظیمات</Text>
            <Text style={styles.lbl}>رمز جدید (حداقل ۴ کاراکتر)</Text>
            <TextInput value={newPass} onChangeText={setNewPass} secureTextEntry placeholder="رمز جدید"
              style={styles.input} placeholderTextColor={T.muted} />
            <TouchableOpacity onPress={changePass} style={[styles.btnMain, { marginTop: 10 }]}>
              <Text style={styles.btnMainTxt}>تغییر رمز</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onLogout} style={[styles.btnGhost, { marginTop: 10 }]}>
              <Text style={styles.btnGhostTxt}>خروج از حساب</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowSettings(false)} style={{ marginTop: 12, alignItems: "center" }}>
              <Text style={[styles.font, { color: T.muted }]}>بستن</Text>
            </TouchableOpacity>
          </View></View>
        </Modal>

        <Modal visible={showAbout} transparent animationType="fade">
          <View style={styles.modalBg}><View style={styles.modal}>
            <Text style={styles.modalTitle}>درباره آشیانه</Text>
            <Text style={[styles.font, { textAlign: "center", lineHeight: 26 }]}>
              آشیانه — خانه‌ی رویاهای ما{"\n"}با برنامه‌ریزی، آینده قشنگ‌تری بسازیم.{"\n\n"}با عشق، برای زندگی بهتر 💗
            </Text>
            <TouchableOpacity onPress={() => setShowAbout(false)} style={[styles.btnMain, { marginTop: 14 }]}>
              <Text style={styles.btnMainTxt}>بستن</Text>
            </TouchableOpacity>
          </View></View>
        </Modal>
      </ScrollView>
    </View>
  );
}
