import React, { useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity, Modal, Alert, ScrollView, RefreshControl } from "react-native";
import { faNum, parsePrice, faDate } from "./theme";
import { api, uid } from "./api";
import { Empty, FAB, withApi, confirmDel, FieldModal, JalaliDateInput, parseNum } from "./ui";
import { todayGreg } from "./jdate";

export default function PlanTab({ T, styles, data, reload, loading }) {
  const [sub, setSub] = useState("inst");
  const tabs = [["inst", "قسط‌ها"], ["inc", "درآمدها"], ["exp", "خرج‌ها"], ["methods", "روش‌ها"]];
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.filters}>
        {tabs.map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setSub(k)} style={[styles.chip, sub === k && styles.chipOn]}>
            <Text style={[styles.chipTxt, sub === k && styles.chipTxtOn]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {sub === "inst" && <Installments T={T} styles={styles} data={data} reload={reload} loading={loading} />}
      {sub === "inc" && <Incomes T={T} styles={styles} data={data} reload={reload} loading={loading} />}
      {sub === "exp" && <Expenses T={T} styles={styles} data={data} reload={reload} loading={loading} />}
      {sub === "methods" && <Methods T={T} styles={styles} data={data} reload={reload} loading={loading} />}
    </View>
  );
}

function Installments({ T, styles, data, reload, loading }) {
  const [modal, setModal] = useState(null);
  const [filter, setFilter] = useState("all");
  let list = [...(data.installments || [])].sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
  if (filter !== "all") list = list.filter((i) => i.status === filter);
  const unpaid = (data.installments || []).filter((i) => i.status !== "paid").reduce((s, i) => s + Number(i.amount || 0), 0);

  const save = async () => {
    if (!(modal.title || "").trim()) return Alert.alert("خطا", "عنوان قسط را وارد کن.");
    if (!modal.due_date) return Alert.alert("خطا", "تاریخ سررسید را انتخاب کن.");
    const obj = { title: modal.title.trim(), amount: parsePrice(modal.amount), method: (modal.method || "").trim(), due_date: modal.due_date, status: modal.status || "pending", note: modal.note || "" };
    const ok = modal.id
      ? await withApi(() => api.updateInstallment(modal.id, obj), reload)
      : await withApi(() => api.addInstallment({ id: uid(), ...obj }), reload);
    if (ok) setModal(null);
  };
  const toggle = (it) => withApi(() => api.updateInstallment(it.id, { status: it.status === "paid" ? "pending" : "paid" }), reload);
  const remove = (it) => confirmDel("حذف قسط", `"${it.title}" حذف شود؟`, () => withApi(() => api.deleteInstallment(it.id), reload));

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.sumCard, { margin: 14, marginBottom: 4 }]}>
        <View style={styles.sumRow}><Text style={styles.font}>مانده اقساط پرداخت‌نشده</Text><Text style={[styles.fontBold, { color: T.gilasi }]}>{faNum(unpaid)} تومان</Text></View>
        <View style={{ flexDirection: "row-reverse", gap: 6, marginTop: 6 }}>
          {[["all", "همه"], ["pending", "پرداخت نشده"], ["paid", "پرداخت شده"]].map(([k, l]) => (
            <TouchableOpacity key={k} onPress={() => setFilter(k)} style={[styles.chip, filter === k && styles.chipOn]}>
              <Text style={[styles.chipTxt, filter === k && styles.chipTxtOn]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <FlatList data={list} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="قسطی ثبت نشده. با + اضافه کن." />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.dot, { backgroundColor: item.status === "paid" ? T.success : T.gilasi }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSub}>{faNum(item.amount)} تومان • {item.method || "—"} • سررسید {faDate(item.due_date)}</Text>
                {item.note ? <Text style={styles.cardSub}>📝 {item.note}</Text> : null}
              </View>
              <TouchableOpacity onPress={() => toggle(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>{item.status === "paid" ? "✅" : "⬜"}</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => setModal({ ...item, amount: String(item.amount ?? "") })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
            </View>
          </View>
        )}
      />
      <FAB styles={styles} onPress={() => setModal({ id: null, title: "", amount: "", method: "", due_date: todayGreg(), status: "pending", note: "" })} />
      <FieldModal styles={styles} visible={!!modal} title={modal?.id ? "ویرایش قسط" : "قسط جدید"}
        onCancel={() => setModal(null)} onSave={save}>
        <ScrollView>
          <Text style={styles.lbl}>عنوان *</Text>
          <TextInput value={modal?.title || ""} onChangeText={(t) => setModal({ ...modal, title: t })} placeholder="مثلاً قسط وام ازدواج" style={styles.input} placeholderTextColor={T.muted} />
          <Text style={styles.lbl}>مبلغ (تومان)</Text>
          <TextInput value={String(modal?.amount ?? "")} onChangeText={(t) => setModal({ ...modal, amount: t })} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
          <Text style={styles.lbl}>نحوه پرداخت</Text>
          <TextInput value={modal?.method || ""} onChangeText={(t) => setModal({ ...modal, method: t })} placeholder="مثلاً اسنپ‌پی" style={styles.input} placeholderTextColor={T.muted} />
          <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {(data.methods || []).map((m) => (
              <TouchableOpacity key={m.id} onPress={() => setModal({ ...modal, method: m.name })}
                style={[styles.chip, modal?.method === m.name && styles.chipOn]}>
                <Text style={[styles.chipTxt, modal?.method === m.name && styles.chipTxtOn]}>{m.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.lbl}>تاریخ سررسید (شمسی)</Text>
          <JalaliDateInput T={T} styles={styles} value={modal?.due_date} onChange={(g) => setModal({ ...modal, due_date: g })} />
          <Text style={styles.lbl}>وضعیت</Text>
          <View style={{ flexDirection: "row-reverse", gap: 6 }}>
            {[["pending", "پرداخت نشده"], ["paid", "پرداخت شده"]].map(([k, l]) => (
              <TouchableOpacity key={k} onPress={() => setModal({ ...modal, status: k })}
                style={[styles.chip, modal?.status === k && styles.chipOn]}>
                <Text style={[styles.chipTxt, modal?.status === k && styles.chipTxtOn]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.lbl}>یادداشت</Text>
          <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} style={styles.input} placeholderTextColor={T.muted} />
        </ScrollView>
      </FieldModal>
    </View>
  );
}

function Incomes({ T, styles, data, reload, loading }) {
  const [modal, setModal] = useState(null);
  const list = [...(data.incomes || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const total = list.reduce((s, i) => s + Number(i.amount || 0), 0);
  const save = async () => {
    if (!(modal.title || "").trim()) return Alert.alert("خطا", "عنوان درآمد را وارد کن.");
    if (!modal.date) return Alert.alert("خطا", "تاریخ را انتخاب کن.");
    const obj = { title: modal.title.trim(), amount: parsePrice(modal.amount), date: modal.date, repeat: modal.repeat || "none", repeat_until: modal.repeat === "monthly" ? (modal.repeat_until || null) : null, note: modal.note || "" };
    const ok = modal.id
      ? await withApi(() => api.updateIncome(modal.id, obj), reload)
      : await withApi(() => api.addIncome({ id: uid(), ...obj }), reload);
    if (ok) setModal(null);
  };
  const remove = (it) => confirmDel("حذف درآمد", `"${it.title}" حذف شود؟`, () => withApi(() => api.deleteIncome(it.id), reload));
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.sumCard, { margin: 14, marginBottom: 4 }]}>
        <View style={styles.sumRow}><Text style={styles.font}>جمع درآمدهای ثبت‌شده</Text><Text style={[styles.fontBold, { color: T.success }]}>{faNum(total)} تومان</Text></View>
      </View>
      <FlatList data={list} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="درآمدی ثبت نشده. با + اضافه کن." />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.dot, { backgroundColor: T.success }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSub}>{faNum(item.amount)} تومان • {faDate(item.date)}{item.repeat === "monthly" ? " • ماهانه" : ""}</Text>
                {item.note ? <Text style={styles.cardSub}>📝 {item.note}</Text> : null}
              </View>
              <TouchableOpacity onPress={() => setModal({ ...item, amount: String(item.amount ?? "") })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
            </View>
          </View>
        )}
      />
      <FAB styles={styles} onPress={() => setModal({ id: null, title: "", amount: "", date: todayGreg(), repeat: "none", repeat_until: null, note: "" })} />
      <FieldModal styles={styles} visible={!!modal} title={modal?.id ? "ویرایش درآمد" : "درآمد جدید"}
        onCancel={() => setModal(null)} onSave={save}>
        <ScrollView>
          <Text style={styles.lbl}>عنوان *</Text>
          <TextInput value={modal?.title || ""} onChangeText={(t) => setModal({ ...modal, title: t })} placeholder="مثلاً حقوق" style={styles.input} placeholderTextColor={T.muted} />
          <Text style={styles.lbl}>مبلغ (تومان)</Text>
          <TextInput value={String(modal?.amount ?? "")} onChangeText={(t) => setModal({ ...modal, amount: t })} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
          <Text style={styles.lbl}>تاریخ (شمسی)</Text>
          <JalaliDateInput T={T} styles={styles} value={modal?.date} onChange={(g) => setModal({ ...modal, date: g })} />
          <Text style={styles.lbl}>تکرار</Text>
          <View style={{ flexDirection: "row-reverse", gap: 6 }}>
            {[["none", "یک‌بار"], ["monthly", "ماهانه"]].map(([k, l]) => (
              <TouchableOpacity key={k} onPress={() => setModal({ ...modal, repeat: k })}
                style={[styles.chip, modal?.repeat === k && styles.chipOn]}>
                <Text style={[styles.chipTxt, modal?.repeat === k && styles.chipTxtOn]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {modal?.repeat === "monthly" && (
            <View>
              <Text style={styles.lbl}>تکرار تا تاریخ (شمسی، خالی = همیشه)</Text>
              <JalaliDateInput T={T} styles={styles} value={modal?.repeat_until} onChange={(g) => setModal({ ...modal, repeat_until: g })} />
            </View>
          )}
          <Text style={styles.lbl}>یادداشت</Text>
          <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} style={styles.input} placeholderTextColor={T.muted} />
        </ScrollView>
      </FieldModal>
    </View>
  );
}

function Expenses({ T, styles, data, reload, loading }) {
  const [modal, setModal] = useState(null);
  const [gfilter, setGfilter] = useState("all");
  const groups = useMemo(() => [...new Set((data.expenses || []).map((e) => e.group_name || "").filter(Boolean))], [data.expenses]);
  let list = [...(data.expenses || [])];
  if (gfilter !== "all") list = list.filter((e) => (e.group_name || "") === gfilter);
  const total = list.reduce((s, e) => s + Number(e.amount || 0), 0);
  const paid = list.reduce((s, e) => s + Math.min(Number(e.paid_amount || 0), Number(e.amount || 0)), 0);
  const save = async () => {
    if (!(modal.title || "").trim()) return Alert.alert("خطا", "عنوان خرج را وارد کن.");
    const amount = parsePrice(modal.amount);
    const paid_amount = Math.min(parsePrice(modal.paid_amount), amount);
    const obj = { title: modal.title.trim(), amount, paid_amount, group_name: (modal.group_name || "").trim(), note: modal.note || "" };
    const ok = modal.id
      ? await withApi(() => api.updateExpense(modal.id, obj), reload)
      : await withApi(() => api.addExpense({ id: uid(), ...obj }), reload);
    if (ok) setModal(null);
  };
  const remove = (it) => confirmDel("حذف خرج", `"${it.title}" حذف شود؟`, () => withApi(() => api.deleteExpense(it.id), reload));
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.sumCard, { margin: 14, marginBottom: 4 }]}>
        <View style={styles.sumRow}><Text style={styles.font}>جمع خرج‌ها</Text><Text style={styles.fontBold}>{faNum(total)} تومان</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>پرداخت‌شده</Text><Text style={[styles.fontBold, { color: T.success }]}>{faNum(paid)} تومان</Text></View>
        <View style={styles.sumRow}><Text style={styles.font}>مانده</Text><Text style={[styles.fontBold, { color: T.gilasi }]}>{faNum(total - paid)} تومان</Text></View>
        <View style={{ flexDirection: "row-reverse", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
          <TouchableOpacity onPress={() => setGfilter("all")} style={[styles.chip, gfilter === "all" && styles.chipOn]}>
            <Text style={[styles.chipTxt, gfilter === "all" && styles.chipTxtOn]}>همه</Text>
          </TouchableOpacity>
          {groups.map((g) => (
            <TouchableOpacity key={g} onPress={() => setGfilter(g)} style={[styles.chip, gfilter === g && styles.chipOn]}>
              <Text style={[styles.chipTxt, gfilter === g && styles.chipTxtOn]}>{g}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <FlatList data={list} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="خرجی ثبت نشده. با + اضافه کن." />}
        renderItem={({ item }) => {
          const pct = Number(item.amount) ? Math.round((Number(item.paid_amount || 0) / Number(item.amount)) * 100) : 0;
          return (
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <View style={[styles.dot, { backgroundColor: T.warning }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSub}>{item.group_name ? `[${item.group_name}] ` : ""}{faNum(item.amount)} تومان • پرداخت {faNum(item.paid_amount || 0)} ({faNum(pct)}٪)</Text>
                  <View style={styles.progressBg}><View style={[styles.progressFg, { width: `${pct}%` }]} /></View>
                  {item.note ? <Text style={styles.cardSub}>📝 {item.note}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => setModal({ ...item, amount: String(item.amount ?? ""), paid_amount: String(item.paid_amount ?? "") })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
      <FAB styles={styles} onPress={() => setModal({ id: null, title: "", amount: "", paid_amount: "", group_name: gfilter !== "all" ? gfilter : "", note: "" })} />
      <FieldModal styles={styles} visible={!!modal} title={modal?.id ? "ویرایش خرج" : "خرج جدید"}
        onCancel={() => setModal(null)} onSave={save}>
        <ScrollView>
          <Text style={styles.lbl}>عنوان *</Text>
          <TextInput value={modal?.title || ""} onChangeText={(t) => setModal({ ...modal, title: t })} placeholder="مثلاً تالار" style={styles.input} placeholderTextColor={T.muted} />
          <Text style={styles.lbl}>گروه (مثلاً عروسی)</Text>
          <TextInput value={modal?.group_name || ""} onChangeText={(t) => setModal({ ...modal, group_name: t })} style={styles.input} placeholderTextColor={T.muted} />
          <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {groups.map((g) => (
              <TouchableOpacity key={g} onPress={() => setModal({ ...modal, group_name: g })}
                style={[styles.chip, modal?.group_name === g && styles.chipOn]}>
                <Text style={[styles.chipTxt, modal?.group_name === g && styles.chipTxtOn]}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={{ flexDirection: "row-reverse", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>مبلغ کل (تومان)</Text>
              <TextInput value={String(modal?.amount ?? "")} onChangeText={(t) => setModal({ ...modal, amount: t })} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>پرداخت‌شده</Text>
              <TextInput value={String(modal?.paid_amount ?? "")} onChangeText={(t) => setModal({ ...modal, paid_amount: t })} keyboardType="numeric" style={styles.input} placeholderTextColor={T.muted} />
            </View>
          </View>
          <Text style={styles.lbl}>یادداشت</Text>
          <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} style={styles.input} placeholderTextColor={T.muted} />
        </ScrollView>
      </FieldModal>
    </View>
  );
}

function Methods({ T, styles, data, reload, loading }) {
  const [modal, setModal] = useState(null);
  const save = async () => {
    const name = (modal.name || "").trim();
    if (!name) return Alert.alert("خطا", "نام روش را وارد کن.");
    const ok = modal.id
      ? await withApi(() => api.updateMethod(modal.id, name), reload)
      : await withApi(() => api.addMethod(name), reload);
    if (ok) setModal(null);
  };
  const remove = (it) => confirmDel("حذف روش", `"${it.name}" حذف شود؟ (اقساط قبلی با همین نام می‌مانند)`, () =>
    withApi(() => api.deleteMethod(it.id), reload));
  return (
    <View style={{ flex: 1 }}>
      <FlatList data={data.methods || []} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="روشی نیست. با + بساز." />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.dot, { backgroundColor: T.rose }]} />
              <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{item.name}</Text></View>
              <TouchableOpacity onPress={() => setModal({ id: item.id, name: item.name })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
            </View>
          </View>
        )}
      />
      <FAB styles={styles} onPress={() => setModal({ id: null, name: "" })} />
      <FieldModal styles={styles} visible={!!modal} title={modal?.id ? "ویرایش روش" : "روش جدید"}
        onCancel={() => setModal(null)} onSave={save}>
        <Text style={styles.lbl}>نام روش *</Text>
        <TextInput value={modal?.name || ""} onChangeText={(t) => setModal({ ...modal, name: t })} placeholder="مثلاً کارت‌به‌کارت" style={styles.input} placeholderTextColor={T.muted} />
      </FieldModal>
    </View>
  );
}
