import React, { useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity, Modal, RefreshControl, Alert } from "react-native";
import { faNum, KIND_LABELS } from "./theme";
import { api, uid } from "./api";
import { Empty, FAB, withApi, confirmDel, FieldModal, parseNum } from "./ui";

const KINDS = ["gold", "coin", "dollar", "toman", "loan", "other"];

export function assetValue(a, prices) {
  const v = Number(a.value_toman);
  if (a.value_toman !== null && a.value_toman !== undefined && a.value_toman !== "" && v > 0) return v;
  const q = Number(a.qty || 0);
  const p = prices || {};
  if (a.kind === "gold" && p.gold_gram_18?.value) return q * Number(p.gold_gram_18.value);
  if (a.kind === "coin" && p.coin_full?.value) return q * Number(p.coin_full.value);
  if (a.kind === "dollar" && p.dollar_irt?.value) return q * Number(p.dollar_irt.value);
  if (a.kind === "toman" || a.kind === "loan") return q;
  return 0;
}

export default function AssetsTab({ T, styles, data, reload, loading }) {
  const [modal, setModal] = useState(null);
  const [priceModal, setPriceModal] = useState(false);
  const [pg, setPg] = useState("");
  const [pc, setPc] = useState("");
  const [pd, setPd] = useState("");

  const prices = data.prices || {};
  const total = useMemo(() => (data.assets || []).reduce((s, a) => s + assetValue(a, prices), 0), [data.assets, prices]);

  const save = async () => {
    if (!(modal.title || "").trim()) return Alert.alert("خطا", "عنوان دارایی را وارد کن.");
    const obj = {
      kind: modal.kind || "other",
      title: modal.title.trim(),
      qty: parseNum(modal.qty),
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
    setPg(prices.gold_gram_18?.value ? String(prices.gold_gram_18.value) : "");
    setPc(prices.coin_full?.value ? String(prices.coin_full.value) : "");
    setPd(prices.dollar_irt && !prices.dollar_irt.auto ? String(prices.dollar_irt.value) : "");
    setPriceModal(true);
  };
  const savePrices = async () => {
    const jobs = [];
    if (pg !== "") jobs.push(api.setPrice("gold_gram_18", parseNum(pg)));
    if (pc !== "") jobs.push(api.setPrice("coin_full", parseNum(pc)));
    if (pd !== "") jobs.push(api.setPrice("dollar_irt", parseNum(pd)));
    const ok = await withApi(async () => { for (const j of jobs) await j; }, reload);
    if (ok) setPriceModal(false);
  };

  const priceRow = (label, p, unit) => (
    <View style={styles.sumRow}>
      <Text style={styles.font}>{label}</Text>
      <Text style={styles.fontBold}>
        {p && Number(p.value) ? faNum(p.value) + " " + unit + (p.auto ? " (خودکار)" : " (دستی)") : "—"}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <FlatList data={data.assets || []} keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={
          <View>
            <View style={styles.sumCard}>
              <Text style={styles.sumTitle}>قیمت روز</Text>
              {priceRow("دلار (تومان)", prices.dollar_irt, "تومان")}
              {priceRow("طلا ۱۸ عیار (گرم)", prices.gold_gram_18, "تومان")}
              {priceRow("سکه تمام بهار", prices.coin_full, "تومان")}
              <TouchableOpacity onPress={openPrices} style={[styles.btnGhost, { marginTop: 8 }]}>
                <Text style={styles.btnGhostTxt}>ویرایش قیمت دستی (طلا / سکه / دلار)</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.sumCard}>
              <View style={styles.sumRow}><Text style={styles.font}>ارزش کل دارایی‌ها</Text><Text style={[styles.fontBold, { color: T.success, fontSize: 17 }]}>{faNum(Math.round(total))} تومان</Text></View>
            </View>
          </View>
        }
        ListEmptyComponent={<Empty styles={styles} text="دارایی ثبت نشده. با + اضافه کن." />}
        renderItem={({ item }) => {
          const v = assetValue(item, prices);
          return (
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <View style={[styles.dot, { backgroundColor: T.success }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSub}>
                    {KIND_LABELS[item.kind] || item.kind} • مقدار: {faNum(item.qty)}
                    {item.note ? ` • ${item.note}` : ""}
                  </Text>
                  <Text style={[styles.cardSub, { color: T.success, fontFamily: "Vazirmatn_700Bold" }]}>ارزش: {v ? faNum(Math.round(v)) + " تومان" : "قیمت نامشخص"}</Text>
                </View>
                <TouchableOpacity onPress={() => setModal({ ...item, qty: String(item.qty ?? ""), value_toman: item.value_toman ?? "" })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
      <FAB styles={styles} onPress={() => setModal({ id: null, kind: "toman", title: "", qty: "", note: "", value_toman: "" })} />
      <FieldModal styles={styles} visible={!!modal} title={modal?.id ? "ویرایش دارایی" : "دارایی جدید"}
        onCancel={() => setModal(null)} onSave={save}>
        <Text style={styles.lbl}>نوع</Text>
        <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
          {KINDS.map((k) => (
            <TouchableOpacity key={k} onPress={() => setModal({ ...modal, kind: k })}
              style={[styles.chip, modal?.kind === k && styles.chipOn]}>
              <Text style={[styles.chipTxt, modal?.kind === k && styles.chipTxtOn]}>{KIND_LABELS[k]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.lbl}>عنوان *</Text>
        <TextInput value={modal?.title || ""} onChangeText={(t) => setModal({ ...modal, title: t })} placeholder="مثلاً گوشواره، سکه، وام ازدواج" style={styles.input} placeholderTextColor={T.muted} />
        <Text style={styles.lbl}>مقدار (گرم / عدد / دلار / تومان)</Text>
        <TextInput value={String(modal?.qty ?? "")} onChangeText={(t) => setModal({ ...modal, qty: t })} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
        <Text style={styles.lbl}>ارزش دستی (تومان، اختیاری — برای «سایر» یا جایگزینی محاسبه)</Text>
        <TextInput value={String(modal?.value_toman ?? "")} onChangeText={(t) => setModal({ ...modal, value_toman: t })} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
        <Text style={styles.lbl}>توضیح</Text>
        <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} style={styles.input} placeholderTextColor={T.muted} />
      </FieldModal>
      <FieldModal styles={styles} visible={priceModal} title="قیمت‌های دستی (تومان)"
        onCancel={() => setPriceModal(false)} onSave={savePrices}>
        <Text style={styles.lbl}>طلا ۱۸ عیار (گرم)</Text>
        <TextInput value={pg} onChangeText={setPg} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
        <Text style={styles.lbl}>سکه تمام بهار آزادی</Text>
        <TextInput value={pc} onChangeText={setPc} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
        <Text style={styles.lbl}>دلار (خالی = خودکار از بازار)</Text>
        <TextInput value={pd} onChangeText={setPd} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
      </FieldModal>
    </View>
  );
}
