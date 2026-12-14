import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TouchableOpacity, Image, Alert, I18nManager, ActivityIndicator, BackHandler } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { bioEnabled, bioAvailable, bioAuth, setBioEnabled } from "./src/bio";
import {
  useFonts, Vazirmatn_400Regular, Vazirmatn_500Medium, Vazirmatn_700Bold,
} from "@expo-google-fonts/vazirmatn";
import { COLORS, DARK, makeStyles } from "./src/theme";
import { api, getCreds, clearCreds } from "./src/api";
import { getRemCfg, rescheduleAll, disableReminders } from "./src/notify";
import { calcFinance } from "./src/summary";
import AuthScreen from "./src/AuthScreen";
import HomeTab from "./src/HomeTab";
import CalTab from "./src/CalTab";
import ShopTab from "./src/ShopTab";
import AssetsTab, { assetValue } from "./src/AssetsTab";
import MaliScreen from "./src/MaliScreen";
import ProfileTab from "./src/ProfileTab";
import { RemModal } from "./src/HomeTab";

try { I18nManager.allowRTL(true); I18nManager.forceRTL(true); } catch {}

const THEME_KEY = "ash_theme";
const ONBOARD_KEY = "ash_onboarded";
const CACHE_KEY = "ash_cache_v1";

// اگه یه صفحه خطای JS بده، فقط همان بخش پیام می‌دهد؛ کل اپ بسته نمی‌شود
class Guard extends React.Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) {
      return (
        <View style={[this.props.styles.center, { justifyContent: "center" }]}>
          <Text style={this.props.styles.fontBold}>این بخش خطا داد</Text>
          <Text style={[this.props.styles.font, { marginTop: 8, fontSize: 12 }]}>{String(this.state.err.message || this.state.err)}</Text>
          <TouchableOpacity onPress={() => this.setState({ err: null })} style={[this.props.styles.btnMain, { marginTop: 16, paddingHorizontal: 24 }]}>
            <Text style={this.props.styles.btnMainTxt}>تلاش مجدد</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function Splash({ T, styles, onStart }) {
  return (
    <View style={[styles.center, { justifyContent: "center" }]}>
      <Text style={{ fontSize: 20 }}>💗</Text>
      <Text style={styles.splashTitle}>خانه رویاهامون</Text>
      <Text style={styles.splashSub}>با برنامه‌ریزی،{"\n"}آینده قشنگ‌تری بسازیم ✨</Text>
      <Image source={require("./assets/icon.png")} style={{ width: 220, height: 220, borderRadius: 40, marginTop: 18 }} />
      <TouchableOpacity onPress={onStart} style={[styles.btnMain, { width: "80%", marginTop: 26, borderRadius: 20 }]}>
        <Text style={styles.btnMainTxt}>شروع کن →</Text>
      </TouchableOpacity>
      <Text style={[styles.splashSub, { marginTop: 18 }]}>با عشق، برای زندگی بهتر 💗</Text>
    </View>
  );
}

const TABS = [["home", "خانه", "🏠"], ["cal", "تقویم", "📅"], ["shop", "جهیزیه", "🛍️"], ["assets", "دارایی‌ها", "💎"], ["profile", "پروفایل", "👤"]];
const TITLES = { home: "خانه 💗", cal: "تقویم", shop: "لیست جهیزیه", assets: "دارایی‌ها", profile: "", mali: "هزینه‌ها و درآمدها" };

export default function App() {
  const [fontsLoaded] = useFonts({ Vazirmatn_400Regular, Vazirmatn_500Medium, Vazirmatn_700Bold });
  const [dark, setDark] = useState(false);
  const T = dark ? DARK : COLORS;
  const styles = useMemo(() => makeStyles(T), [dark]);

  const [onboarded, setOnboarded] = useState(null);
  const [auth, setAuth] = useState(null);
  const [username, setUsername] = useState("");
  const [tab, setTab] = useState("home");
  const [mali, setMali] = useState(null); // {initialTab} or null
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [db, setDb] = useState({ categories: [], subs: [], items: [] });
  const [installments, setInstallments] = useState([]);
  const [methods, setMethods] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [assets, setAssets] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [prices, setPrices] = useState({});
  const [remCfg, setRemCfg] = useState({ on: false, hour: 21, days: 2 });
  const [remOpen, setRemOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  // ShopTab صفحه داخلی (grid/subs/items/add) دارد؛ برای دکمه بک گوشی،
  // ShopTab هر رندر تابع برگشت‌به‌عقب را اینجا ثبت می‌کند (null یعنی در grid هستیم)
  const shopBackRef = useRef(null);

  // دکمه بک سخت‌افزاری اندروید: مالی ← بستن مالی، تب غیرخانه ← خانه، خانه ← خروج
  useEffect(() => {
    const onBack = () => {
      if (mali) { setMali(null); return true; }
      if (tab === "shop" && shopBackRef.current) { shopBackRef.current(); return true; }
      if (tab !== "home") { setTab("home"); return true; }
      return false;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
    return () => sub.remove();
  }, [tab, mali]);

  useEffect(() => {
    SecureStore.getItemAsync(THEME_KEY).then((v) => { if (v === "dark") setDark(true); }).catch(() => {});
    SecureStore.getItemAsync(ONBOARD_KEY).then((v) => setOnboarded(v === "1")).catch(() => setOnboarded(false));
    (async () => {
      try {
        const c = await getCreds();
        if (!c) { setAuth(false); return; }
        setUsername(c.username || "");
        const [bioOn, bioCap] = [await bioEnabled(), await bioAvailable()];
        if (bioOn && bioCap) { setAuth(true); setLocked(true); return; }
        setAuth(true);
        const rc = await getRemCfg();
        setRemCfg(rc);
        reloadAll();
      } catch {
        // هر خطایی در شروع (مثلاً SecureStore) نباید روی لودینگ گیر کند
        setAuth(false);
      }
    })();
  }, []);

  const doToggleTheme = async () => {
    const v = !dark;
    setDark(v);
    await SecureStore.setItemAsync(THEME_KEY, v ? "dark" : "light").catch(() => {});
  };

  const applyData = (d) => {
    setDb({ categories: d.st.categories || [], subs: d.st.subs || [], items: d.st.items || [] });
    setInstallments(d.ins || []);
    setMethods(d.met || []);
    setIncomes(d.inc || []);
    setAssets(d.ass || []);
    setExpenses(d.exp || []);
    setPrices(d.pr || {});
  };

  // اول کش آخرین داده روی گوشی نشان داده می‌شود تا صفحه‌ها فوری باز شوند؛ بعد از سرور به‌روز می‌شود
  const loadCache = async () => {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) applyData(JSON.parse(raw));
    } catch {}
  };

  const reloadAll = async () => {
    setLoading(true);
    setOffline(false);
    try {
      let d;
      try {
        d = await api.snapshot();
      } catch (e) {
        // سرور هنوز افزونه‌ی جدید را ندارد: همان ۷ درخواست قبلی
        if (e.message === "OFFLINE" || e.message === "AUTH" || e.message === "NO_AUTH") throw e;
        const [st, ins, met, inc, ass, exp, pr] = await Promise.all([
          api.state(), api.installments(), api.methods(), api.incomes(), api.assets(), api.expenses(), api.prices(),
        ]);
        d = { st, ins, met, inc, ass, exp, pr };
      }
      applyData(d);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(d)).catch(() => {});
      const cfg = await getRemCfg();
      setRemCfg(cfg);
      setLoading(false);
      if (cfg.on) {
        // همگام‌سازی یادآورها پس‌زمینه است و نباید لودینگ را نگه دارد
        rescheduleAll({ installments: d.ins || [], incomes: d.inc || [], expenses: d.exp || [] }, cfg).catch(() => {});
      }
      return;
    } catch (e) {
      if (e.message === "AUTH" || e.message === "NO_AUTH") { setAuth(false); }
      else if (e.message === "OFFLINE") { setOffline(true); }
      else { Alert.alert("خطا", "دریافت اطلاعات ناموفق بود."); }
    }
    setLoading(false);
  };

  // فقط یک‌بار بعد از ورود؛ جابه‌جایی تب دیگر درخواست شبکه نمی‌فرستد
  useEffect(() => { if (auth && !locked) { loadCache(); reloadAll(); } }, [auth, locked]);

  const finance = useMemo(() => calcFinance(db.items), [db]);
  const instUnpaid = useMemo(() => installments.filter((i) => i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0), [installments]);
  const expUnpaid = useMemo(() => expenses.reduce((s, e) => s + (Number(e.amount || 0) - Math.min(Number(e.paid_amount || 0), Number(e.amount || 0))), 0), [expenses]);
  const assetsTotal = useMemo(() => assets.reduce((s, a) => s + assetValue(a, prices), 0), [assets, prices]);
  const overall = assetsTotal - finance.remain - instUnpaid - expUnpaid;

  const logout = () => Alert.alert("خروج", "از حساب خارج شوی؟", [
    { text: "انصراف", style: "cancel" },
    { text: "خروج", style: "destructive", onPress: async () => { await disableReminders().catch(() => {}); await clearCreds(); await AsyncStorage.removeItem(CACHE_KEY).catch(() => {}); setAuth(false); setTab("home"); setMali(null); } },
  ]);

  if (!fontsLoaded || onboarded === null || auth === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={T.gilasi} />
        <Text style={styles.font}>در حال بارگذاری آشیانه...</Text>
      </View>
    );
  }
  if (!onboarded) return <Splash T={T} styles={styles} onStart={async () => { await SecureStore.setItemAsync(ONBOARD_KEY, "1").catch(() => {}); setOnboarded(true); }} />;
  if (!auth) return <AuthScreen T={T} styles={styles} onDone={async () => {
    const c = await getCreds();
    setUsername((c && c.username) || "");
    setAuth(true);
    setRemCfg(await getRemCfg());
    reloadAll();
    try {
      if (await bioAvailable() && !(await bioEnabled())) {
        Alert.alert("ورود سریع", "ورود با اثر انگشت فعال شود؟", [
          { text: "فعلاً نه", style: "cancel" },
          {
            text: "فعال شود", onPress: async () => {
              if (await bioAuth()) { await setBioEnabled(true); Alert.alert("انجام شد", "از این به بعد با اثر انگشت وارد می‌شوی."); }
            },
          },
        ]);
      }
    } catch {}
  }} />;
  if (locked) return (
    <View style={[styles.center, { justifyContent: "center" }]}>
      <StatusBar style={dark ? "light" : "dark"} />
      <Image source={require("./assets/icon.png")} style={{ width: 110, height: 110, borderRadius: 26, marginBottom: 14 }} />
      <Text style={[styles.fontBold, { fontSize: 20 }]}>خوش برگشتی 👋</Text>
      <Text style={[styles.font, { marginTop: 4 }]}>{username}</Text>
      <TouchableOpacity onPress={async () => { if (await bioAuth()) { setLocked(false); reloadAll(); } }} style={[styles.btnMain, { width: "70%", marginTop: 22, borderRadius: 20 }]}>
        <Text style={styles.btnMainTxt}>🔒 ورود با اثر انگشت</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => { setLocked(false); setAuth(false); }} style={{ marginTop: 14 }}>
        <Text style={[styles.font, { color: T.muted }]}>ورود با رمز عبور</Text>
      </TouchableOpacity>
    </View>
  );
  if (offline && db.categories.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={[styles.font, { fontSize: 16 }]}>اینترنت وصل نیست</Text>
        <Text style={styles.font}>اپ فقط آنلاین کار می‌کند تا همه دیتای به‌روز را ببینند.</Text>
        <TouchableOpacity onPress={reloadAll} style={[styles.btnMain, { marginTop: 14, paddingHorizontal: 30 }]}>
          <Text style={styles.btnMainTxt}>تلاش مجدد</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const inMali = !!mali;
  return (
    <View style={styles.root}>
      <StatusBar style={dark ? "light" : "dark"} />
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {inMali ? (
            <TouchableOpacity onPress={() => setMali(null)} style={styles.hbtn}><Text style={styles.hbtnTxt}>›</Text></TouchableOpacity>
          ) : tab === "home" ? (
            <TouchableOpacity onPress={() => setTab("profile")} style={styles.hbtn}><Text style={styles.hbtnTxt}>⚙️</Text></TouchableOpacity>
          ) : <View style={{ width: 38 }} />}
          <Text style={styles.headerTitle}>{inMali ? TITLES.mali : TITLES[tab]}</Text>
          {tab === "home" && !inMali ? (
            <TouchableOpacity onPress={() => setRemOpen(true)} style={styles.hbtn}><Text style={styles.hbtnTxt}>🔔</Text></TouchableOpacity>
          ) : <View style={{ width: 38 }} />}
        </View>
      </View>
      {loading && <View style={styles.syncBar}><Text style={styles.syncTxt}>در حال همگام‌سازی...</Text></View>}
      <Guard key={inMali ? "mali" : tab} styles={styles}>
      <View style={{ flex: 1 }}>
        {inMali ? (
          <MaliScreen T={T} styles={styles}
            data={{ installments, methods, incomes, assets, expenses, prices, shop: db }}
            finance={finance} overall={overall} reload={reloadAll} loading={loading} initialTab={mali.initialTab} />
        ) : tab === "home" ? (
          <HomeTab T={T} styles={styles}
            data={{ installments, methods, incomes, assets, expenses, prices, shop: db }}
            reload={reloadAll} loading={loading}
            goTab={setTab} openMali={(t) => setMali({ initialTab: t })} />
        ) : tab === "cal" ? (
          <CalTab T={T} styles={styles} data={{ installments, incomes, expenses }} reload={reloadAll} loading={loading} />
        ) : tab === "shop" ? (
          <ShopTab T={T} styles={styles} db={db} reload={reloadAll} loading={loading} innerBackRef={shopBackRef} />
        ) : tab === "assets" ? (
          <AssetsTab T={T} styles={styles} data={{ assets, prices }} reload={reloadAll} loading={loading} />
        ) : (
          <ProfileTab T={T} styles={styles} username={username}
            allData={{ installments, incomes, expenses }} reloadAll={reloadAll}
            onLogout={logout} setDark={setDark} dark={dark} />
        )}
      </View>
      </Guard>
      <RemModal T={T} styles={styles} visible={remOpen} onClose={() => setRemOpen(false)}
        data={{ installments, incomes, expenses }} reload={reloadAll} />
      {!inMali && (
        <View style={styles.tabbar}>
          {TABS.map(([k, l, icon]) => (
            <TouchableOpacity key={k} onPress={() => setTab(k)} style={styles.tabBtn}>
              <Text style={{ fontSize: 20 }}>{icon}</Text>
              <Text style={[styles.tabTxt, tab === k && styles.tabTxtOn]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
