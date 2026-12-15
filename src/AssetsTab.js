import React, { useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity, RefreshControl, Alert } from "react-native";
import { faNum, faToman, KIND_LABELS, KIND_ICON, KIND_UNITS } from "./theme";
import { api, uid } from "./api";
import { Empty, FAB, withApi, confirmDel, FieldModal, Dropdown, NumInput, parseNum } from "./ui";
import { todayGreg } from "./jdate";

const KINDS = ["gold", "coin", "dollar", "toman", "loan", "other"];

export function assetValue(a, prices) {
  const v = Number(a.value_toman);
  if (a.value_toman !== null && a.value_toman !== undefined && a.value_toman !== "" && v > 0) return v;
  const q = Number(a.qty || 0);
  const unitK = unitFactor(a.kind, a.unit);
  const p = prices || {};
  if (a.kind === "gold" && p.gold_gram_18?.value) return q * unitK * Number(p.gold_gram_18.value);
  if (a.kind === "coin") {
    // واحد قدیمی coin یعنی تمام؛ هر نوع سکه قیمت خودش را دارد
    const key = a.unit === "half" ? "coin_half" : a.unit === "quarter" ? "coin_quarter" : "coin_full";
    if (p[key]?.value) return q * unitK * Number(p[key].value);
    if (p.coin_full?.value) return q * unitK * Number(p.coin_full.value);
    return 0;
  }
  if (a.kind === "dollar") {
    // دلار آزاد و تتر دو قیمت جدا هستند
    const key = a.unit === "usdt" ? "tether_irt" : "dollar_irt";
    const fb = a.unit === "usdt" ? "dollar_irt" : "tether_irt";
    if (p[key]?.value) return q * unitK * Number(p[key].value);
    if (p[fb]?.value) return q * unitK * Number(p[fb].value);
    return 0;
  }
  if (a.kind === "toman" || a.kind === "loan") return q * unitK;
  return 0;
}

function unitFactor(kind, unit) {
  const list = KIND_UNITS[kind] || [];
  const u = list.find((x) => x.v === unit) || list[0];
  return u ? u.k : 1;
}

function unitLabelOf(a) {
  if (a.kind === "coin" && (a.unit === "coin" || !a.unit)) return "تمام";
  const list = KIND_UNITS[a.kind] || [];
  const u = list.find((x) => x.v === a.unit) || list[0];
  return u ? u.l : "";
}

export default function AssetsTab({ T, styles, data, reload, loading }) {
  const [modal, setModal] = useState(null);
  const [priceModal, setPriceModal] = useState(false);
  const [pg, setPg] = useState("");
  const [pc, setPc] = useState("");
  const [ph, setPh] = useState("");
  const [pq, setPq] = useState("");
  const [pd, setPd] = useState("");
  const [pt, setPt] = useState("");

  const prices = data.prices || {};
  const total = useMemo(() => (data.assets || []).reduce((s, a) => s + assetValue(a, prices), 0), [data.assets, prices]);

  const save = async () => {
    if (!(modal.title || "").trim()) return Alert.alert("خطا", "عنوان دارایی را وارد کن.");
    const kind = modal.kind || "other";
    const defUnit = (KIND_UNITS[kind] || [])[0]?.v || "";
    const obj = {
      kind,
      title: modal.title.trim(),
      qty: parseNum(modal.qty),
      unit: modal.unit || defUnit,
      note: modal.note || "",
      value_toman: modal.value_toman === "" || modal.value_toman === null || modal.value_toman === undefined ? null : parseNum(modal.value_toman),
    };
    const ok = modal.id
      ? await withApi(() => api.updateAsset(modal.id, obj), reload)
      : await withApi(() => api.addAsset({ id: uid(), ...obj }), reload);
    if (ok) setModal(null);
  };
  const remove = (it) => confirmDel("حذف دارایی", `"${it.title}" حذف شود؟`, () => withApi(() => api.deleteAsset(it.id), reload));

  const openPrices = () => {
    const man = (k) => (prices[k] && !prices[k].auto && Number(prices[k].value) ? String(prices[k].value) : "");
    setPg(man("gold_gram_18"));
    setPc(man("coin_full"));
    setPh(man("coin_half"));
    setPq(man("coin_quarter"));
    setPd(man("dollar_irt"));
    setPt(man("tether_irt"));
    setPriceModal(true);
  };
  const savePrices = async () => {
    const jobs = [];
    const cur = (k) => (prices[k] && !prices[k].auto ? Number(prices[k].value) : 0);
    const put = (k, val) => { if (val !== "" || cur(k) > 0) jobs.push(api.setPrice(k, val === "" ? 0 : parseNum(val))); };
    // خالی + قیمت دستی موجود = پاک کردن (برگشت به خودکار)؛ خالی بدون قیمت دستی = بدون تغییر
    put("gold_gram_18", pg);
    put("coin_full", pc);
    put("coin_half", ph);
    put("coin_quarter", pq);
    put("dollar_irt", pd);
    put("tether_irt", pt);
    const ok = await withApi(async () => { for (const j of jobs) await j; }, reload);
    if (ok) setPriceModal(false);
  };

  const priceRow = (label, icon, p, unit, maybeEst) => {
    const suffix = !p || !Number(p.value)
      ? "ثبت نشده"
      : faNum(p.value) + " " + unit + (p.auto ? ((maybeEst && !p.exact) ? " (خودکار، تخمینی)" : " (خودکار)") : " (دستی)");
    return (
      <View style={[styles.card, { flexDirection: "row", direction: "rtl", alignItems: "center", gap: 10 }]}>
        <Text style={{ fontSize: 30 }}>{icon}</Text>
        <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
          <Text style={styles.cardTitle}>{label}</Text>
          <Text style={styles.cardSub}>{suffix}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <FlatList data={data.assets || []} keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: 14, paddingBottom: 180 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={
          <View style={[styles.sumCard, { alignItems: "center" }]}>
            <Text style={styles.sumTitle}>ارزش کل دارایی‌ها</Text>
            <Text style={[styles.fontBold, { fontSize: 22, color: T.success }]}>{faToman(Math.round(total))}</Text>
          </View>
        }
        ListEmptyComponent={<Empty styles={styles} text="دارایی ثبت نشده. با + اضافه کن." />}
        renderItem={({ item }) => {
          const v = assetValue(item, prices);
          return (
            <View style={[styles.card, { flexDirection: "row", direction: "rtl", alignItems: "center", gap: 10 }]}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: T.pastel, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 30 }}>{KIND_ICON[item.kind] || "📦"}</Text>
              </View>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSub}>{KIND_LABELS[item.kind] || item.kind} • مقدار: {faNum(item.qty)} {unitLabelOf(item)}{item.note ? ` • ${item.note}` : ""}</Text>
                <Text style={[styles.cardSub, { color: T.success, fontFamily: "Vazirmatn_700Bold" }]}>ارزش: {v ? faToman(Math.round(v)) : "—"}</Text>
              </View>
              <View>
                <TouchableOpacity onPress={() => setModal({ ...item, qty: String(item.qty ?? ""), value_toman: item.value_toman ?? "" })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          <View style={{ marginTop: 4 }}>
            <Text style={[styles.sumTitle, { textAlign: "right", marginBottom: 8, alignSelf: "flex-start" }]}>قیمت‌های روز بازار</Text>
            {priceRow("دلار آزاد", "💵", prices.dollar_irt, "تومان")}
            {priceRow("تتر", "💵", prices.tether_irt, "تومان")}
            {priceRow("طلا ۱۸ عیار (گرم)", "🪙", prices.gold_gram_18, "تومان", true)}
            {priceRow("سکه تمام", "🪙", prices.coin_full, "تومان", true)}
            {priceRow("نیم سکه", "🪙", prices.coin_half, "تومان", true)}
            {priceRow("ربع سکه", "🪙", prices.coin_quarter, "تومان", true)}
            <TouchableOpacity onPress={openPrices} style={[styles.btnGhost, { marginTop: 4 }]}>
              <Text style={styles.btnGhostTxt}>ویرایش قیمت دستی (خالی = خودکار)</Text>
            </TouchableOpacity>
          </View>
        }
      />
      <TouchableOpacity onPress={() => setModal({ id: null, kind: "toman", unit: "toman", title: "", qty: "", note: "", value_toman: "" })} style={styles.fab}>
        <Text style={styles.fabTxt}>+ افزودن دارایی</Text>
      </TouchableOpacity>
      <FieldModal styles={styles} visible={!!modal} title={modal?.id ? "ویرایش دارایی" : "دارایی جدید"}
        onCancel={() => setModal(null)} onSave={save}>
        <Text style={styles.lbl}>نوع دارایی</Text>
        <Dropdown styles={styles} T={T} value={modal?.kind || "other"} placeholder="نوع دارایی"
          options={KINDS.map((k) => ({ v: k, l: KIND_LABELS[k] || k }))}
          onPick={(v) => setModal({ ...modal, kind: v, unit: ((KIND_UNITS[v] || [])[0] || {}).v || "" })} />
        <Text style={styles.lbl}>واحد</Text>
        <Dropdown styles={styles} T={T} value={modal?.unit || ""} placeholder="واحد"
          options={(KIND_UNITS[modal?.kind || "other"] || []).map((u) => ({ v: u.v, l: u.l }))}
          onPick={(v) => setModal({ ...modal, unit: v })} />
        <Text style={styles.lbl}>عنوان *</Text>
        <TextInput value={modal?.title || ""} onChangeText={(t) => setModal({ ...modal, title: t })} placeholder="مثلاً گوشواره، سکه، وام ازدواج" style={styles.input} placeholderTextColor={T.muted} />
        <Text style={styles.lbl}>مقدار (برای طلا اعشار هم قبول می‌کند، مثل 2.44)</Text>
        <NumInput styles={styles} T={T} value={modal?.qty} onChange={(t) => setModal({ ...modal, qty: t })} placeholder="۰" decimal />
        <Text style={styles.lbl}>ارزش دستی (تومان) — جایگزین محاسبه خودکار؛ خالی = خودکار</Text>
        <NumInput styles={styles} T={T} value={modal?.value_toman} onChange={(t) => setModal({ ...modal, value_toman: t })} placeholder="۰" />
        <Text style={styles.lbl}>توضیح</Text>
        <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} style={styles.input} placeholderTextColor={T.muted} />
      </FieldModal>
      <FieldModal styles={styles} visible={priceModal} title="قیمت‌های دستی (تومان)"
        onCancel={() => setPriceModal(false)} onSave={savePrices}>
        <Text style={styles.lbl}>طلا ۱۸ عیار (گرم) — خالی = خودکار</Text>
        <NumInput styles={styles} T={T} value={pg} onChange={setPg} placeholder="۰" />
        <Text style={styles.lbl}>سکه تمام — خالی = خودکار</Text>
        <NumInput styles={styles} T={T} value={pc} onChange={setPc} placeholder="۰" />
        <Text style={styles.lbl}>نیم سکه — خالی = خودکار</Text>
        <NumInput styles={styles} T={T} value={ph} onChange={setPh} placeholder="۰" />
        <Text style={styles.lbl}>ربع سکه — خالی = خودکار</Text>
        <NumInput styles={styles} T={T} value={pq} onChange={setPq} placeholder="۰" />
        <Text style={styles.lbl}>دلار آزاد — خالی = خودکار از بازار</Text>
        <NumInput styles={styles} T={T} value={pd} onChange={setPd} placeholder="۰" />
        <Text style={styles.lbl}>تتر — خالی = خودکار از بازار</Text>
        <NumInput styles={styles} T={T} value={pt} onChange={setPt} placeholder="۰" />
      </FieldModal>
    </View>
  );
}
