import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, Alert, I18nManager, ActivityIndicator, ScrollView, RefreshControl } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import {
  useFonts, Vazirmatn_400Regular, Vazirmatn_500Medium, Vazirmatn_700Bold,
} from "@expo-google-fonts/vazirmatn";
import { COLORS, DARK, makeStyles, faNum } from "./src/theme";
import { api, getCreds, clearCreds } from "./src/api";
import { remindersEnabled, reminderHour, rescheduleDaily, disableReminders } from "./src/notify";
import { calcFinance, summaryText } from "./src/summary";
import AuthScreen from "./src/AuthScreen";
import ShopTab from "./src/ShopTab";
import PlanTab from "./src/PlanTab";
import CalTab from "./src/CalTab";
import AssetsTab, { assetValue } from "./src/AssetsTab";
import FinanceTab from "./src/FinanceTab";

try { I18nManager.allowRTL(true); I18nManager.forceRTL(true); } catch {}

const THEME_KEY = "ash_theme";

export default function App() {
  const [fontsLoaded] = useFonts({ Vazirmatn_400Regular, Vazirmatn_500Medium, Vazirmatn_700Bold });
  const [dark, setDark] = useState(false);
  const T = dark ? DARK : COLORS;
  const styles = useMemo(() => makeStyles(T), [dark]);

  const [auth, setAuth] = useState(null);
  const [tab, setTab] = useState("shop");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [db, setDb] = useState({ categories: [], subs: [], items: [] });
  const [installments, setInstallments] = useState([]);
  const [methods, setMethods] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [assets, setAssets] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [prices, setPrices] = useState({});
  const [remCfg, setRemCfg] = useState({ on: false, hour: 21 });

  useEffect(() => {
    SecureStore.getItemAsync(THEME_KEY).then((v) => { if (v === "dark") setDark(true); }).catch(() => {});
    (async () => {
      const c = await getCreds();
      if (!c) { setAuth(false); return; }
      setAuth(true);
      setRemCfg({ on: await remindersEnabled(), hour: await reminderHour() });
      reloadAll();
    })();
  }, []);

  const toggleTheme = async () => {
    const v = !dark;
    setDark(v);
    await SecureStore.setItemAsync(THEME_KEY, v ? "dark" : "light").catch(() => {});
  };

  const reloadAll = async () => {
    setLoading(true);
    setOffline(false);
    try {
      const [st, ins, met, inc, ass, exp, pr] = await Promise.all([
        api.state(), api.installments(), api.methods(), api.incomes(), api.assets(), api.expenses(), api.prices(),
      ]);
      const shop = { categories: st.categories || [], subs: st.subs || [], items: st.items || [] };
      setDb(shop);
      setInstallments(ins || []);
      setMethods(met || []);
      setIncomes(inc || []);
      setAssets(ass || []);
      setExpenses(exp || []);
      setPrices(pr || {});
      if (await remindersEnabled()) {
        await rescheduleDaily(await reminderHour(), summaryText(shop, ins || [])).catch(() => {});
      }
    } catch (e) {
      if (e.message === "AUTH" || e.message === "NO_AUTH") { setAuth(false); }
      else if (e.message === "OFFLINE") { setOffline(true); }
      else { Alert.alert("خطا", "دریافت اطلاعات ناموفق بود."); }
    }
    setLoading(false);
  };

  useEffect(() => { if (auth) reloadAll(); }, [tab, auth]);

  const finance = useMemo(() => calcFinance(db.items), [db]);
  const instUnpaid = useMemo(() => installments.filter((i) => i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0), [installments]);
  const expUnpaid = useMemo(() => expenses.reduce((s, e) => s + (Number(e.amount || 0) - Math.min(Number(e.paid_amount || 0), Number(e.amount || 0))), 0), [expenses]);
  const assetsTotal = useMemo(() => assets.reduce((s, a) => s + assetValue(a, prices), 0), [assets, prices]);
  const overall = assetsTotal - finance.remain - instUnpaid - expUnpaid;

  if (!fontsLoaded || auth === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={T.gilasi} />
        <Text style={styles.font}>در حال بارگذاری آشیانه...</Text>
      </View>
    );
  }
  if (!auth) return <AuthScreen T={T} styles={styles} onDone={async () => {
    setAuth(true);
    setRemCfg({ on: await remindersEnabled(), hour: await reminderHour() });
    reloadAll();
  }} />;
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

  const titles = { shop: "آشیانه", plan: "قسط و درآمد", cal: "تقویم", assets: "دارایی‌ها", finance: "وضعیت مالی" };
  const tabs = [["shop", "خرید"], ["plan", "اقساط"], ["cal", "تقویم"], ["assets", "دارایی"], ["finance", "مالی"]];

  return (
    <View style={styles.root}>
      <StatusBar style={dark ? "light" : "light"} />
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ width: 70 }} />
          <Text style={styles.headerTitle}>{titles[tab]}</Text>
          <View style={{ flexDirection: "row-reverse", gap: 6 }}>
            <TouchableOpacity onPress={toggleTheme} style={styles.hbtn}>
              <Text style={styles.hbtnTxt}>{dark ? "☀️" : "🌙"}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Alert.alert("خروج", "از حساب خارج شوی؟", [
              { text: "انصراف", style: "cancel" },
              { text: "خروج", style: "destructive", onPress: async () => { await disableReminders().catch(() => {}); await clearCreds(); setAuth(false); } },
            ])} style={styles.hbtn}>
              <Text style={styles.hbtnTxt}>خروج</Text>
            </TouchableOpacity>
          </View>
        </View>
        {(tab === "shop" || tab === "finance") && (
          <View style={styles.financeStrip}>
            <Text style={styles.financeTxt}>پرداخت‌شده: {faNum(finance.paid)} تومان</Text>
            <Text style={styles.financeTxt}> • </Text>
            <Text style={styles.financeTxt}>مانده/قسط: {faNum(finance.remain)} تومان</Text>
          </View>
        )}
      </View>
      {loading && <View style={styles.syncBar}><Text style={styles.syncTxt}>در حال همگام‌سازی...</Text></View>}
      <View style={{ flex: 1 }}>
        {tab === "shop" && <ShopTab T={T} styles={styles} db={db} reload={reloadAll} loading={loading} />}
        {tab === "plan" && <PlanTab T={T} styles={styles} data={{ installments, methods, incomes, expenses }} reload={reloadAll} loading={loading} />}
        {tab === "cal" && <CalTab T={T} styles={styles} data={{ installments, incomes }} reload={reloadAll} loading={loading} />}
        {tab === "assets" && <AssetsTab T={T} styles={styles} data={{ assets, prices }} reload={reloadAll} loading={loading} />}
        {tab === "finance" && (
          <FinanceTab T={T} styles={styles} db={db} finance={finance}
            assetsTotal={assetsTotal} instUnpaid={instUnpaid} expUnpaid={expUnpaid} overall={overall}
            remCfg={remCfg} setRemCfg={setRemCfg} reload={reloadAll} loading={loading}
            all={{ dbState: db, inst: installments }} />
        )}
      </View>
      <View style={styles.tabbar}>
        {tabs.map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setTab(k)} style={styles.tabBtn}>
            <Text style={[styles.tabTxt, tab === k && styles.tabTxtOn]}>{l}</Text>
            {tab === k && <View style={styles.tabDot} />}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
