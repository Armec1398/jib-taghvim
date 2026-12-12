import React, { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, Alert } from "react-native";
import { api, apiErrorFa, authApi, saveCreds, clearCreds, getCreds, isOnline } from "./api";
import { bioAvailable, bioAuth } from "./bio";

export default function AuthScreen({ T, styles, onDone }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [canBio, setCanBio] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    (async () => {
      const c = await getCreds();
      setHasSaved(!!c);
      if (c) setUsername(c.username || "");
      setCanBio(await bioAvailable());
    })();
  }, []);

  const bioLogin = async () => {
    const ok = await bioAuth();
    if (!ok) return;
    setBusy(true);
    try {
      await api.state();
      onDone();
    } catch {
      await clearCreds();
      Alert.alert("خطا", "نشست منقضی شده؛ رمز را دوباره وارد کن.");
    }
    setBusy(false);
  };

  const submit = async () => {
    if (!username.trim()) return Alert.alert("خطا", "شماره موبایل را وارد کن (مثل 09123456789).");
    if (mode !== "forgot" && !password.trim()) return Alert.alert("خطا", "رمز را وارد کن.");
    if (!(await isOnline())) return Alert.alert("خطا", "اینترنت وصل نیست.");
    setBusy(true);
    try {
      if (mode === "login") {
        const r = await authApi.login(username.trim(), password);
        await saveCreds(r.user.username, r.token);
        onDone();
      } else if (mode === "register") {
        const r = await authApi.register(username.trim(), password, email.trim());
        await saveCreds(r.user.username, r.token);
        Alert.alert("خوش آمدی", "حسابت ساخته شد و وارد شدی.");
        onDone();
      } else {
        await authApi.forgot(username.trim());
        Alert.alert("ارسال شد", "لینک بازیابی به ایمیل حسابت فرستاده شد.");
        setMode("login");
      }
    } catch (e) {
      await clearCreds();
      Alert.alert("خطا", apiErrorFa(e));
    }
    setBusy(false);
  };

  return (
    <View style={styles.center}>
      <Text style={[styles.font, { fontSize: 22, fontFamily: "Vazirmatn_700Bold", color: T.gilasi }]}>آشیانه</Text>
      <Text style={[styles.font, { marginTop: 6 }]}>لیست خرید و مدیریت مالی خانواده</Text>
      <View style={{ flexDirection: "row", gap: 6, marginTop: 16 }}>
        {[["login", "ورود"], ["register", "ثبت‌نام"], ["forgot", "فراموشی رمز"]].map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setMode(k)} style={[styles.chip, mode === k && styles.chipOn]}>
            <Text style={[styles.chipTxt, mode === k && styles.chipTxtOn]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput value={username} onChangeText={setUsername} placeholder="شماره موبایل (09...)" keyboardType="numeric"
        style={[styles.input, { width: "100%", marginTop: 14 }]} placeholderTextColor={T.muted} />
      {mode !== "forgot" && (
        <TextInput value={password} onChangeText={setPassword} placeholder="رمز (حداقل ۴ کاراکتر)" secureTextEntry
          style={[styles.input, { width: "100%", marginTop: 10 }]} placeholderTextColor={T.muted} />
      )}
      {mode === "register" && (
        <TextInput value={email} onChangeText={setEmail} placeholder="ایمیل (اختیاری، برای بازیابی رمز)" autoCapitalize="none" keyboardType="email-address"
          style={[styles.input, { width: "100%", marginTop: 10 }]} placeholderTextColor={T.muted} />
      )}
      <TouchableOpacity onPress={submit} disabled={busy} style={[styles.btnMain, { width: "100%", marginTop: 14, opacity: busy ? 0.6 : 1 }]}>
        <Text style={styles.btnMainTxt}>{busy ? "صبر کن..." : mode === "login" ? "ورود" : mode === "register" ? "ثبت‌نام" : "ارسال لینک بازیابی"}</Text>
      </TouchableOpacity>
      {mode === "login" && hasSaved && canBio && (
        <TouchableOpacity onPress={bioLogin} disabled={busy} style={[styles.btnGhost, { width: "100%", marginTop: 10 }]}>
          <Text style={styles.btnGhostTxt}>🔒 ورود با اثر انگشت</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
