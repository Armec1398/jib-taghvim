import React, { useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity, ScrollView, RefreshControl, Alert } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { faNum, faToman, parsePrice, faDate } from "./theme";
import { api, uid } from "./api";
import { Empty, withApi, confirmDel, FieldModal, JalaliPicker, Dropdown, NumInput } from "./ui";
import { todayGreg } from "./jdate";

function Donut({ T, styles, pct, size = 150, stroke = 16, centerTop, centerBottom }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ alignItems: "center", marginVertical: 6 }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={T.border} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={T.gilasi} strokeWidth={stroke} fill="none"
          strokeDasharray={`${(c * Math.min(100, pct)) / 100} ${c}`} strokeLinecap="round"
          rotation="-90" origin={`${size / 2},${size / 2}`} />
      </Svg>
      <View style={{ position: "absolute", top: 0, bottom: 0, justifyContent: "center", alignItems: "center" }}>
        <Text style={[styles.fontBold, { fontSize: 16 }]}>{centerTop}</Text>
        <Text style={[styles.font, { fontSize: 12 }]}>{centerBottom}</Text>
      </View>
    </View>
  );
}

export default function MaliScreen({ T, styles, data, reload, loading, initialTab, finance, overall }) {
  const [sub, setSub] = useState(initialTab || "all");
  const [modal, setModal] = useState(null);
  const [methodModal, setMethodModal] = useState(null);
  const [gfilter, setGfilter] = useState("all");

  const expenses = data.expenses || [];
  const incomes = data.incomes || [];
  const installments = data.installments || [];
  const groups = useMemo(() => [...new Set(expenses.map((e) => e.group_name || "").filter(Boolean))], [expenses]);

  // خریدهای انجام‌شده (وضعیت «خرید شده» + قیمت) و اقساط پرداخت‌شده هم جزو هزینه‌ها حساب می‌شوند
  const shopItems = (data.shop && data.shop.items) || [];
  const shopAmt = (it) => Number(it.paidAmount) || Number(it.price) || 0;
  const boughtItems = shopItems.filter((i) => i.status === "bought" && shopAmt(i) > 0);
  const boughtTotal = boughtItems.reduce((s, i) => s + shopAmt(i), 0);
  const paidInst = installments.filter((i) => i.status === "paid");
  const paidInstTotal = paidInst.reduce((s, i) => s + Number(i.amount || 0), 0);

  const expTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0) + boughtTotal + paidInstTotal;
  const expPaid = expenses.reduce((s, e) => s + Math.min(Number(e.paid_amount || 0), Number(e.amount || 0)), 0) + boughtTotal + paidInstTotal;
  const incTotal = incomes.reduce((s, i) => s + Number(i.amount || 0), 0);
  const instUnpaid = installments.filter((i) => i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0);
  const expPct = expTotal ? Math.round((expPaid / expTotal) * 100) : 0;

  const shopDerived = boughtItems.map((i) => ({ ...i, _t: "shop", amount: shopAmt(i), date: i.boughtDate || i.bought_date || todayGreg() }));
  let list = [];
  if (sub === "all" || sub === "exp") list = list.concat(expenses.map((e) => ({ ...e, _t: "exp" })));
  if (sub === "all" || sub === "exp") list = list.concat(shopDerived);
  if (sub === "all" || sub === "inc") list = list.concat(incomes.map((e) => ({ ...e, _t: "inc" })));
  if (sub === "all" || sub === "inst") list = list.concat(installments.map((e) => ({ ...e, _t: "inst" })));
  if (sub === "exp") list = list.concat(paidInst.map((e) => ({ ...e, _t: "inst" })));
  if (sub === "exp" && gfilter !== "all") list = list.filter((e) => (e.group_name || "") === gfilter);
  list.sort((a, b) => String(b.date || b.due_date || "").localeCompare(String(a.date || a.due_date || "")));

  const openAdd = () => {
    if (sub === "inc") return { type: "inc", id: null, title: "", amount: "", date: todayGreg(), repeat: "none", repeat_until: null, note: "" };
    if (sub === "inst") return { type: "inst", id: null, title: "", amount: "", method: "", due_date: todayGreg(), status: "pending", note: "" };
    return { type: "exp", id: null, title: "", amount: "", paid_amount: "", paid_mode: "none", group_name: gfilter !== "all" ? gfilter : "", note: "", date: todayGreg() };
  };

  const save = async () => {
    const t = (modal.title || "").trim();
    if (!t) return Alert.alert("خطا", "عنوان را وارد کن.");
    let ok = false;
    if (modal.type === "exp") {
      const amount = parsePrice(modal.amount);
      const paid_amount = modal.paid_mode === "full" ? amount : modal.paid_mode === "part" ? Math.min(parsePrice(modal.paid_amount), amount) : 0;
      const obj = { title: t, amount, paid_amount, group_name: (modal.group_name || "").trim(), note: modal.note || "", date: modal.date || null };
      ok = modal.id ? await withApi(() => api.updateExpense(modal.id, obj), reload) : await withApi(() => api.addExpense({ id: uid(), ...obj }), reload);
    } else if (modal.type === "inc") {
      if (!modal.date) return Alert.alert("خطا", "تاریخ را انتخاب کن.");
      const obj = { title: t, amount: parsePrice(modal.amount), date: modal.date, repeat: modal.repeat || "none", repeat_until: modal.repeat === "monthly" ? (modal.repeat_until || null) : null, note: modal.note || "" };
      ok = modal.id ? await withApi(() => api.updateIncome(modal.id, obj), reload) : await withApi(() => api.addIncome({ id: uid(), ...obj }), reload);
    } else if (modal.type === "shop") {
      if (!modal.id) return Alert.alert("خطا", "مورد یافت نشد.");
      const obj = { name: t, price: parsePrice(modal.amount), store: (modal.store || "").trim(), boughtDate: modal.date || todayGreg(), note: modal.note || "" };
      ok = await withApi(() => api.updateItem(modal.id, obj), reload);
    } else {
      if (!modal.due_date) return Alert.alert("خطا", "تاریخ سررسید را انتخاب کن.");
      const obj = { title: t, amount: parsePrice(modal.amount), method: (modal.method || "").trim(), due_date: modal.due_date, status: modal.status || "pending", note: modal.note || "" };
      ok = modal.id ? await withApi(() => api.updateInstallment(modal.id, obj), reload) : await withApi(() => api.addInstallment({ id: uid(), ...obj }), reload);
    }
    if (ok) setModal(null);
  };

  const remove = (it) => {
    const acts = { exp: () => api.deleteExpense(it.id), inc: () => api.deleteIncome(it.id), inst: () => api.deleteInstallment(it.id), shop: () => api.deleteItem(it.id) };
    const msg = it._t === "shop" ? `"${it.title}" حذف شود؟ (از جهیزیه هم حذف می‌شود)` : `"${it.title}" حذف شود؟`;
    confirmDel("حذف", msg, () => withApi(acts[it._t], reload));
  };
  const toggleInst = (it) => withApi(() => api.updateInstallment(it.id, { status: it.status === "paid" ? "pending" : "paid" }), reload);

  const saveMethod = async () => {
    const name = (methodModal.name || "").trim();
    if (!name) return Alert.alert("خطا", "نام روش را وارد کن.");
    const ok = methodModal.id
      ? await withApi(() => api.updateMethod(methodModal.id, name), reload)
      : await withApi(() => api.addMethod(name), reload);
    if (ok) setMethodModal(null);
  };

  const editItem = (it) => {
    if (it._t === "shop") {
      setModal({ type: "shop", id: it.id, title: it.title || it.name || "", amount: String(it.price ?? ""), store: it.store || "", note: it.note || "", date: it.boughtDate || it.bought_date || it.date || todayGreg() });
      return;
    }
    const paid_mode = it._t === "exp"
      ? (Number(it.paid_amount || 0) >= Number(it.amount || 0) && Number(it.amount || 0) > 0 ? "full" : Number(it.paid_amount || 0) > 0 ? "part" : "none")
      : undefined;
    setModal({ type: it._t, ...it, amount: String(it.amount ?? ""), paid_amount: String(it.paid_amount ?? ""), paid_mode });
  };

  const rowIcon = { exp: "🛍️", inc: "💰", inst: "🧾", shop: "🛒" };
  const rowAmt = (it) => it._t === "inc" ? `+${faNum(it.amount)}` : faNum(it._t === "exp" ? Number(it.amount) - Number(it.paid_amount || 0) : it.amount);
  const rowSub = (it) => it._t === "exp"
    ? `${it.group_name ? `[${it.group_name}] ` : ""}${faNum(it.paid_amount || 0)} از ${faNum(it.amount)} پرداخت شده • ${faDate(it.date)}`
    : it._t === "inc" ? `${it.repeat === "monthly" ? "ماهانه • " : ""}${faDate(it.date)}`
    : it._t === "shop" ? `خرید انجام‌شده • ${faDate(it.date)}${it.store ? ` • ${it.store}` : ""}`
    : `${it.method || "—"} • سررسید ${faDate(it.due_date)} • ${it.status === "paid" ? "پرداخت شده" : "پرداخت نشده"}`;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 150 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <View style={styles.sumCard}>
          <View style={styles.sumRow}><Text style={styles.font}>مانده خریدها</Text><Text style={styles.fontBold}>{faNum(finance.remain)}</Text></View>
          <View style={styles.sumRow}><Text style={styles.font}>جمع درآمدها</Text><Text style={[styles.fontBold, { color: T.success }]}>{faNum(incTotal)}</Text></View>
        </View>

        <View style={{ flexDirection: "row", direction: "rtl", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
          {[["all", "همه"], ["exp", "هزینه‌ها"], ["inc", "درآمدها"], ["inst", "اقساط"]].map(([k, l]) => (
            <TouchableOpacity key={k} onPress={() => setSub(k)} style={[styles.chip, sub === k && styles.chipOn]}>
              <Text style={[styles.chipTxt, sub === k && styles.chipTxtOn]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {(sub === "all" || sub === "exp") && (
          <View style={styles.sumCard}>
            <Text style={styles.sumTitle}>مجموع هزینه‌ها</Text>
            <Donut T={T} styles={styles} pct={expPct} centerTop={`${faToman(expTotal)}`} centerBottom={`${faNum(expPct)}٪ پرداخت شده`} />
            {sub === "exp" && (
              <View style={{ flexDirection: "row", direction: "rtl", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                <TouchableOpacity onPress={() => setGfilter("all")} style={[styles.chip, gfilter === "all" && styles.chipOn]}>
                  <Text style={[styles.chipTxt, gfilter === "all" && styles.chipTxtOn]}>همه</Text>
                </TouchableOpacity>
                {groups.map((g) => (
                  <TouchableOpacity key={g} onPress={() => setGfilter(g)} style={[styles.chip, gfilter === g && styles.chipOn]}>
                    <Text style={[styles.chipTxt, gfilter === g && styles.chipTxtOn]}>{g}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {sub === "inst" && (
          <View style={styles.sumCard}>
            <View style={styles.sumRow}><Text style={styles.font}>مانده اقساط</Text><Text style={[styles.fontBold, { color: T.gilasi }]}>{faToman(instUnpaid)}</Text></View>
            <Text style={styles.lbl}>روش‌های پرداخت</Text>
            <View style={{ flexDirection: "row", direction: "rtl", gap: 6, flexWrap: "wrap" }}>
              {(data.methods || []).map((m) => (
                <View key={m.id} style={[styles.chip, { flexDirection: "row", direction: "rtl", alignItems: "center", gap: 4 }]}>
                  <Text style={styles.chipTxt}>{m.name}</Text>
                  <TouchableOpacity onPress={() => confirmDel("حذف روش", `"${m.name}" حذف شود؟`, () => withApi(() => api.deleteMethod(m.id), reload))}>
                    <Text style={[styles.font, { fontSize: 16 }]}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity onPress={() => setMethodModal({ id: null, name: "" })} style={[styles.chip, { borderStyle: "dashed" }]}>
                <Text style={styles.chipTxt}>+ روش</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Text style={[styles.sumTitle, { textAlign: "right", marginTop: 4, alignSelf: "flex-start" }]}>جزئیات {sub === "exp" ? "هزینه‌ها" : sub === "inc" ? "درآمدها" : sub === "inst" ? "اقساط" : "همه"}</Text>
        {list.length === 0 && <Empty styles={styles} text="موردی نیست. با دکمه زیر اضافه کن." />}
        {list.map((it) => (
          <View key={it._t + it.id} style={styles.card}>
            <View style={styles.cardRow}>
              <Text style={{ fontSize: 26 }}>{rowIcon[it._t]}</Text>
              <View style={{ flex: 1, direction: "rtl", alignItems: "flex-start" }}>
                <Text style={styles.cardTitle}>{it.title}</Text>
                <Text style={styles.cardSub}>{rowSub(it)}</Text>
              </View>
              <Text style={[styles.fontBold, { color: it._t === "inc" ? T.success : T.text }]}>{rowAmt(it)}</Text>
              <View>
                {it._t === "inst" && (
                  <TouchableOpacity onPress={() => toggleInst(it)} style={styles.miniBtn}><Text style={styles.miniTxt}>{it.status === "paid" ? "✅" : "⬜"}</Text></TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => editItem(it)} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(it)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <TouchableOpacity onPress={() => setModal(sub === "all" ? { type: "exp", id: null, title: "", amount: "", paid_amount: "", paid_mode: "none", group_name: "", note: "", date: todayGreg() } : openAdd())} style={styles.fab}>
        <Text style={styles.fabTxt}>+ افزودن {sub === "inc" ? "درآمد" : sub === "inst" ? "قسط" : "هزینه یا درآمد"}</Text>
      </TouchableOpacity>

      <FieldModal styles={styles} visible={!!modal}
        title={modal?.type === "shop" ? "ویرایش خرید جهیزیه" : (modal?.id ? "ویرایش " : modal?.type === "inc" ? "درآمد جدید" : modal?.type === "inst" ? "قسط جدید" : "هزینه جدید")}
        onCancel={() => setModal(null)} onSave={save}>
        <ScrollView>
          <Text style={styles.lbl}>عنوان *</Text>
          <TextInput value={modal?.title || ""} onChangeText={(t) => setModal({ ...modal, title: t })} style={styles.input} placeholderTextColor={T.muted} />
          <Text style={styles.lbl}>مبلغ (تومان)</Text>
          <NumInput styles={styles} T={T} value={modal?.amount} onChange={(t) => setModal({ ...modal, amount: t })} placeholder="۰" />
          {modal?.type === "exp" && (
            <View>
              <Text style={styles.lbl}>وضعیت پرداخت</Text>
              <Dropdown styles={styles} T={T} value={modal?.paid_mode || "none"} placeholder="وضعیت پرداخت"
                options={[{ v: "none", l: "پرداخت نشده" }, { v: "part", l: "جزئی" }, { v: "full", l: "کامل" }]}
                onPick={(v) => setModal({ ...modal, paid_mode: v })} />
              {modal?.paid_mode === "part" && (
                <View>
                  <Text style={styles.lbl}>مبلغ پرداخت‌شده</Text>
                  <NumInput styles={styles} T={T} value={modal?.paid_amount} onChange={(t) => setModal({ ...modal, paid_amount: t })} placeholder="۰" />
                </View>
              )}
            </View>
          )}
          {modal?.type === "exp" && (
            <View>
              <Text style={styles.lbl}>گروه</Text>
              <Dropdown styles={styles} T={T} value={modal?.group_name || ""} placeholder="انتخاب گروه"
                options={groups.map((g) => ({ v: g, l: g }))} allowCustom customLabel="گروه جدید..."
                onPick={(v) => setModal({ ...modal, group_name: v })} />
              <Text style={styles.lbl}>تاریخ (شمسی)</Text>
              <JalaliPicker styles={styles} T={T} value={modal?.date} onChange={(g) => setModal({ ...modal, date: g })} />
            </View>
          )}
          {modal?.type === "inc" && (
            <View>
              <Text style={styles.lbl}>تاریخ (شمسی)</Text>
              <JalaliPicker styles={styles} T={T} value={modal?.date} onChange={(g) => setModal({ ...modal, date: g })} />
              <Text style={styles.lbl}>تکرار</Text>
              <Dropdown styles={styles} T={T} value={modal?.repeat || "none"} placeholder="تکرار"
                options={[{ v: "none", l: "یک‌بار" }, { v: "monthly", l: "ماهانه" }]}
                onPick={(v) => setModal({ ...modal, repeat: v })} />
              {modal?.repeat === "monthly" && (
                <View>
                  <Text style={styles.lbl}>تکرار تا تاریخ (خالی = همیشه)</Text>
                  <JalaliPicker styles={styles} T={T} value={modal?.repeat_until} onChange={(g) => setModal({ ...modal, repeat_until: g })} />
                </View>
              )}
            </View>
          )}
          {modal?.type === "inst" && (
            <View>
              <Text style={styles.lbl}>نحوه پرداخت</Text>
              <Dropdown styles={styles} T={T} value={modal?.method || ""} placeholder="انتخاب روش پرداخت"
                options={(data.methods || []).map((m) => ({ v: m.name, l: m.name }))} allowCustom customLabel="روش جدید..."
                onPick={(v) => setModal({ ...modal, method: v })} />
              <Text style={styles.lbl}>سررسید (شمسی)</Text>
              <JalaliPicker styles={styles} T={T} value={modal?.due_date} onChange={(g) => setModal({ ...modal, due_date: g })} />
              <Text style={styles.lbl}>وضعیت</Text>
              <Dropdown styles={styles} T={T} value={modal?.status || "pending"} placeholder="وضعیت"
                options={[{ v: "pending", l: "پرداخت نشده" }, { v: "paid", l: "پرداخت شده" }]}
                onPick={(v) => setModal({ ...modal, status: v })} />
            </View>
          )}
          {modal?.type === "shop" && (
            <View>
              <Text style={styles.lbl}>قیمت (تومان)</Text>
              <NumInput styles={styles} T={T} value={modal?.amount} onChange={(t) => setModal({ ...modal, amount: t })} placeholder="۰" />
              <Text style={styles.lbl}>فروشگاه</Text>
              <TextInput value={modal?.store || ""} onChangeText={(t) => setModal({ ...modal, store: t })} placeholder="دیجی‌کالا" style={styles.input} placeholderTextColor={T.muted} />
              <Text style={styles.lbl}>تاریخ خرید (شمسی)</Text>
              <JalaliPicker styles={styles} T={T} value={modal?.date} onChange={(g) => setModal({ ...modal, date: g })} />
            </View>
          )}
          <Text style={styles.lbl}>یادداشت</Text>
          <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} style={styles.input} placeholderTextColor={T.muted} />
        </ScrollView>
      </FieldModal>

      <FieldModal styles={styles} visible={!!methodModal} title={methodModal?.id ? "ویرایش روش" : "روش جدید"}
        onCancel={() => setMethodModal(null)} onSave={saveMethod}>
        <Text style={styles.lbl}>نام روش *</Text>
        <TextInput value={methodModal?.name || ""} onChangeText={(t) => setMethodModal({ ...methodModal, name: t })} style={styles.input} placeholderTextColor={T.muted} />
      </FieldModal>
    </View>
  );
}
