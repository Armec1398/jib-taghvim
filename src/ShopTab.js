import React, { useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity, Modal, Alert, Image, ScrollView, RefreshControl } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { PRIORITY, STATUS, PAY_METHOD, faNum, parsePrice } from "./theme";
import { faDate } from "./theme";
import { api, uploadMedia, uid } from "./api";
import { Empty, FAB, withApi, confirmDel } from "./ui";

export default function ShopTab({ T, styles, db, reload, loading }) {
  const [nav, setNav] = useState({ screen: "home" });
  const [search, setSearch] = useState("");
  if (nav.screen === "subs") return <SubScreen T={T} styles={styles} db={db} nav={nav} setNav={setNav} reload={reload} loading={loading} />;
  if (nav.screen === "items") return <ItemScreen T={T} styles={styles} db={db} nav={nav} reload={reload} loading={loading} />;
  const cats = db.categories.filter((c) => !search || c.name.includes(search));
  return <CategoryScreen T={T} styles={styles} db={db} cats={cats} setNav={setNav} reload={reload} loading={loading} search={search} setSearch={setSearch} />;
}

function CategoryScreen({ T, styles, db, cats, setNav, reload, loading, search, setSearch }) {
  const [modal, setModal] = useState(null);
  const save = async () => {
    const name = (modal.name || "").trim();
    if (!name) return Alert.alert("خطا", "نام دسته را وارد کن.");
    const ok = modal.mode === "add"
      ? await withApi(() => api.addCategory(name), reload)
      : await withApi(() => api.updateCategory(modal.id, name), reload);
    if (ok) setModal(null);
  };
  const remove = (item) => confirmDel("حذف دسته", `"${item.name}" و همه زیرمنوها و اقلامش از سرور حذف می‌شن. مطمئنی؟`, () =>
    withApi(() => api.deleteCategory(item.id), reload));
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 14, paddingBottom: 0 }}>
        <TextInput value={search} onChangeText={setSearch} placeholder="جست‌وجوی دسته..."
          placeholderTextColor={T.muted} style={styles.search} />
      </View>
      <FlatList data={cats} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="هنوز دسته‌ای نیست. با دکمه + بساز." />}
        renderItem={({ item }) => {
          const subCount = db.subs.filter((s) => s.categoryId === item.id).length;
          return (
            <TouchableOpacity style={styles.card} onPress={() => setNav({ screen: "subs", categoryId: item.id })}>
              <View style={styles.cardRow}>
                <View style={styles.dot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Text style={styles.cardSub}>{faNum(subCount)} زیرمنو</Text>
                </View>
                <TouchableOpacity onPress={() => setModal({ mode: "edit", id: item.id, name: item.name })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
                <Text style={styles.arrow}>‹</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      <FAB styles={styles} onPress={() => setModal({ mode: "add", name: "" })} />
      <Modal visible={!!modal} transparent animationType="slide">
        <View style={styles.modalBg}><View style={styles.modal}>
          <Text style={styles.modalTitle}>{modal?.mode === "add" ? "دسته جدید" : "ویرایش دسته"}</Text>
          <TextInput value={modal?.name || ""} onChangeText={(t) => setModal({ ...modal, name: t })}
            placeholder="مثلاً آشپزخانه" style={styles.input} placeholderTextColor={T.muted} />
          <View style={styles.modalRow}>
            <TouchableOpacity onPress={() => setModal(null)} style={styles.btnGhost}><Text style={styles.btnGhostTxt}>انصراف</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} style={styles.btnMain}><Text style={styles.btnMainTxt}>ذخیره در سرور</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}

function SubScreen({ T, styles, db, nav, setNav, reload, loading }) {
  const [modal, setModal] = useState(null);
  const subs = db.subs.filter((s) => s.categoryId === nav.categoryId);
  const catName = (db.categories.find((c) => c.id === nav.categoryId) || {}).name || "";
  const save = async () => {
    const name = (modal.name || "").trim();
    if (!name) return Alert.alert("خطا", "نام زیرمنو را وارد کن.");
    const ok = modal.mode === "add"
      ? await withApi(() => api.addSub(nav.categoryId, name), reload)
      : await withApi(() => api.updateSub(modal.id, name), reload);
    if (ok) setModal(null);
  };
  const remove = (item) => confirmDel("حذف زیرمنو", "اقلام داخلش هم از سرور حذف می‌شن.", () =>
    withApi(() => api.deleteSub(item.id), reload));
  return (
    <View style={{ flex: 1 }}>
      <TouchableOpacity onPress={() => setNav({ screen: "home" })} style={{ paddingHorizontal: 14, paddingTop: 8 }}>
        <Text style={[styles.font, { color: T.gilasi }]}>‹ برگشت به دسته‌ها ({catName})</Text>
      </TouchableOpacity>
      <FlatList data={subs} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="زیرمنویی نیست. مثلاً «ظروف پخت» بساز." />}
        renderItem={({ item }) => {
          const n = db.items.filter((i) => i.subId === item.id).length;
          const bought = db.items.filter((i) => i.subId === item.id && i.status === "bought").length;
          return (
            <TouchableOpacity style={styles.card} onPress={() => setNav({ screen: "items", categoryId: nav.categoryId, subId: item.id })}>
              <View style={styles.cardRow}>
                <View style={[styles.dot, { backgroundColor: T.rose }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Text style={styles.cardSub}>{faNum(bought)} از {faNum(n)} خرید شده</Text>
                </View>
                <TouchableOpacity onPress={() => setModal({ mode: "edit", id: item.id, name: item.name })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
                <Text style={styles.arrow}>‹</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      <FAB styles={styles} onPress={() => setModal({ mode: "add", name: "" })} />
      <Modal visible={!!modal} transparent animationType="slide">
        <View style={styles.modalBg}><View style={styles.modal}>
          <Text style={styles.modalTitle}>{modal?.mode === "add" ? "زیرمنوی جدید" : "ویرایش زیرمنو"}</Text>
          <TextInput value={modal?.name || ""} onChangeText={(t) => setModal({ ...modal, name: t })}
            placeholder="مثلاً چاقوها" style={styles.input} placeholderTextColor={T.muted} />
          <View style={styles.modalRow}>
            <TouchableOpacity onPress={() => setModal(null)} style={styles.btnGhost}><Text style={styles.btnGhostTxt}>انصراف</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} style={styles.btnMain}><Text style={styles.btnMainTxt}>ذخیره در سرور</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}

const blankItem = (subId) => ({
  subId, name: "", photo: null, priority: "normal", status: "not_bought",
  store: "", price: "", paidAmount: "", payMethod: "cash", receipt: null, note: "",
});

function ItemScreen({ T, styles, db, nav, reload, loading }) {
  const [modal, setModal] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState(null);
  let items = db.items.filter((i) => i.subId === nav.subId);
  if (filter !== "all") items = items.filter((i) => i.status === filter);

  const pickAndUpload = async (cb) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert("دسترسی لازم است", "اجازه گالری را بده.");
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (r.canceled || !r.assets?.[0]?.uri) return;
    setUploading(true);
    try {
      const url = await uploadMedia(r.assets[0].uri, "jz-" + uid() + ".jpg");
      if (!url) throw new Error("HTTP0");
      cb(url);
    } catch {
      Alert.alert("خطا", "آپلود عکس به سرور ناموفق بود.");
    }
    setUploading(false);
  };

  const save = async () => {
    const name = (modal.name || "").trim();
    if (!name) return Alert.alert("خطا", "نام کالا را وارد کن.");
    const obj = {
      ...modal, name,
      id: undefined,
      price: parsePrice(modal.price),
      paidAmount: modal.paidAmount === "" ? (modal.status === "bought" ? parsePrice(modal.price) : 0) : parsePrice(modal.paidAmount),
    };
    delete obj.id;
    const ok = modal.id
      ? await withApi(() => api.updateItem(modal.id, obj), reload)
      : await withApi(() => api.addItem({ id: uid(), ...obj }), reload);
    if (ok) setModal(null);
  };

  const remove = (id) => confirmDel("حذف کالا", "از سرور حذف شود؟", () =>
    withApi(() => api.deleteItem(id), reload));

  const cycleStatus = (item) => {
    const next = item.status === "not_bought" ? "buying" : item.status === "buying" ? "bought" : "not_bought";
    const paidAmount = next === "bought" ? Number(item.price || 0) : Number(item.paidAmount || 0);
    withApi(() => api.updateItem(item.id, { status: next, paidAmount }), reload);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.filters}>
        {[["all", "همه"], ["not_bought", "خرید نشده"], ["buying", "در حال خرید"], ["bought", "خرید شده"]].map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setFilter(k)} style={[styles.chip, filter === k && styles.chipOn]}>
            <Text style={[styles.chipTxt, filter === k && styles.chipTxtOn]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList data={items} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 14, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListEmptyComponent={<Empty styles={styles} text="هنوز کالایی ثبت نشده. با + اضافه کن." />}
        renderItem={({ item }) => {
          const p = PRIORITY[item.priority] || PRIORITY.normal;
          const s = STATUS[item.status] || STATUS.not_bought;
          return (
            <TouchableOpacity style={styles.itemCard} onPress={() => setView(item)}>
              {item.photo ? <Image source={{ uri: item.photo }} style={styles.thumb} /> : <View style={[styles.thumb, styles.thumbEmpty]}><Text>🛒</Text></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <View style={{ flexDirection: "row-reverse", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <View style={[styles.badge, { backgroundColor: p.bg }]}><Text style={[styles.badgeTxt, { color: p.color }]}>{p.label}</Text></View>
                  <TouchableOpacity onPress={() => cycleStatus(item)} style={[styles.badge, { backgroundColor: s.bg }]}>
                    <Text style={[styles.badgeTxt, { color: s.color }]}>{s.label} ↻</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.cardSub}>
                  {item.store ? "🏪 " + item.store + " • " : ""}{Number(item.price) ? faNum(item.price) + " تومان" : "بدون قیمت"}
                  {item.payMethod ? " • " + (PAY_METHOD[item.payMethod]?.label || "") : ""}
                </Text>
              </View>
              <View>
                <TouchableOpacity onPress={() => setModal({ ...item, price: String(item.price ?? ""), paidAmount: String(item.paidAmount ?? "") })} style={styles.miniBtn}><Text style={styles.miniTxt}>✏️</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item.id)} style={styles.miniBtn}><Text style={styles.miniTxt}>🗑️</Text></TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      <FAB styles={styles} onPress={() => setModal({ ...blankItem(nav.subId), id: null })} />

      <Modal visible={!!modal} transparent animationType="slide">
        <View style={styles.modalBg}><ScrollView contentContainerStyle={{ padding: 20, paddingTop: 40 }}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{modal?.id ? "ویرایش کالا" : "کالای جدید"}</Text>
            <Text style={styles.lbl}>نام کالا *</Text>
            <TextInput value={modal?.name || ""} onChangeText={(t) => setModal({ ...modal, name: t })} placeholder="مثلاً سرویس قابلمه" style={styles.input} placeholderTextColor={T.muted} />
            <Text style={styles.lbl}>عکس محصول {uploading ? "(در حال آپلود...)" : ""}</Text>
            <View style={{ flexDirection: "row-reverse", gap: 8, alignItems: "center" }}>
              {modal?.photo ? <Image source={{ uri: modal.photo }} style={{ width: 64, height: 64, borderRadius: 12 }} /> : null}
              <TouchableOpacity style={[styles.btnGhost, uploading && { opacity: 0.5 }]} disabled={uploading} onPress={() => pickAndUpload((url) => setModal({ ...modal, photo: url }))}>
                <Text style={styles.btnGhostTxt}>{modal?.photo ? "تعویض عکس" : "📷 انتخاب و آپلود عکس"}</Text>
              </TouchableOpacity>
              {modal?.photo ? <TouchableOpacity onPress={() => setModal({ ...modal, photo: null })}><Text style={{ color: T.gilasi, fontFamily: "Vazirmatn_500Medium" }}>حذف</Text></TouchableOpacity> : null}
            </View>
            <Text style={styles.lbl}>اولویت</Text>
            <View style={{ flexDirection: "row-reverse", gap: 6 }}>
              {Object.values(PRIORITY).map((o) => (
                <TouchableOpacity key={o.key} onPress={() => setModal({ ...modal, priority: o.key })}
                  style={[styles.chip, modal?.priority === o.key && { backgroundColor: o.color, borderColor: o.color }]}>
                  <Text style={[styles.chipTxt, modal?.priority === o.key && { color: "#fff" }]}>{o.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.lbl}>وضعیت</Text>
            <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
              {Object.values(STATUS).map((o) => (
                <TouchableOpacity key={o.key} onPress={() => setModal({ ...modal, status: o.key })}
                  style={[styles.chip, modal?.status === o.key && { backgroundColor: o.color, borderColor: o.color }]}>
                  <Text style={[styles.chipTxt, modal?.status === o.key && { color: "#fff" }]}>{o.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.lbl}>فروشگاه</Text>
            <TextInput value={modal?.store || ""} onChangeText={(t) => setModal({ ...modal, store: t })} placeholder="مثلاً بازار، دیجی‌کالا..." style={styles.input} placeholderTextColor={T.muted} />
            <View style={{ flexDirection: "row-reverse", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.lbl}>قیمت کل (تومان)</Text>
                <TextInput value={String(modal?.price ?? "")} onChangeText={(t) => setModal({ ...modal, price: t })} keyboardType="numeric" placeholder="۰" style={styles.input} placeholderTextColor={T.muted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.lbl}>مبلغ پرداخت‌شده</Text>
                <TextInput value={String(modal?.paidAmount ?? "")} onChangeText={(t) => setModal({ ...modal, paidAmount: t })} keyboardType="numeric" placeholder="۰" style={styles.input} placeholderTextColor={T.muted} />
              </View>
            </View>
            <Text style={styles.lbl}>نحوه خرید</Text>
            <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
              {Object.values(PAY_METHOD).map((o) => (
                <TouchableOpacity key={o.key} onPress={() => setModal({ ...modal, payMethod: o.key })}
                  style={[styles.chip, modal?.payMethod === o.key && styles.chipOn]}>
                  <Text style={[styles.chipTxt, modal?.payMethod === o.key && styles.chipTxtOn]}>{o.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.lbl}>رسید خرید {uploading ? "(در حال آپلود...)" : ""}</Text>
            <View style={{ flexDirection: "row-reverse", gap: 8, alignItems: "center" }}>
              {modal?.receipt ? <Image source={{ uri: modal.receipt }} style={{ width: 64, height: 64, borderRadius: 12 }} /> : null}
              <TouchableOpacity style={[styles.btnGhost, uploading && { opacity: 0.5 }]} disabled={uploading} onPress={() => pickAndUpload((url) => setModal({ ...modal, receipt: url }))}>
                <Text style={styles.btnGhostTxt}>{modal?.receipt ? "تعویض رسید" : "🧾 آپلود رسید"}</Text>
              </TouchableOpacity>
              {modal?.receipt ? <TouchableOpacity onPress={() => setModal({ ...modal, receipt: null })}><Text style={{ color: T.gilasi, fontFamily: "Vazirmatn_500Medium" }}>حذف</Text></TouchableOpacity> : null}
            </View>
            <Text style={styles.lbl}>یادداشت</Text>
            <TextInput value={modal?.note || ""} onChangeText={(t) => setModal({ ...modal, note: t })} placeholder="توضیح اختیاری..." style={[styles.input, { height: 70, textAlignVertical: "top" }]} multiline placeholderTextColor={T.muted} />
            <View style={styles.modalRow}>
              <TouchableOpacity onPress={() => setModal(null)} style={styles.btnGhost}><Text style={styles.btnGhostTxt}>انصراف</Text></TouchableOpacity>
              <TouchableOpacity onPress={save} style={styles.btnMain}><Text style={styles.btnMainTxt}>ذخیره در سرور</Text></TouchableOpacity>
            </View>
          </View>
        </ScrollView></View>
      </Modal>

      <Modal visible={!!view} transparent animationType="fade">
        <View style={styles.modalBg}><View style={styles.modal}>
          {view?.photo ? <Image source={{ uri: view.photo }} style={{ width: "100%", height: 180, borderRadius: 14, marginBottom: 10 }} /> : null}
          <Text style={styles.modalTitle}>{view?.name}</Text>
          <Text style={styles.font}>فروشگاه: {view?.store || "—"}</Text>
          <Text style={styles.font}>قیمت: {Number(view?.price) ? faNum(view.price) + " تومان" : "—"}</Text>
          <Text style={styles.font}>پرداخت‌شده: {faNum(view?.paidAmount || 0)} تومان</Text>
          <Text style={styles.font}>نحوه خرید: {PAY_METHOD[view?.payMethod]?.label || "—"}</Text>
          <Text style={styles.font}>اولویت: {PRIORITY[view?.priority]?.label || "—"} • وضعیت: {STATUS[view?.status]?.label || "—"}</Text>
          {view?.note ? <Text style={styles.font}>📝 {view.note}</Text> : null}
          {view?.receipt ? <Image source={{ uri: view.receipt }} style={{ width: "100%", height: 220, borderRadius: 14, marginTop: 10 }} resizeMode="contain" /> : <Text style={styles.font}>🧾 رسیدی ثبت نشده</Text>}
          <TouchableOpacity onPress={() => setView(null)} style={[styles.btnMain, { marginTop: 14 }]}><Text style={styles.btnMainTxt}>بستن</Text></TouchableOpacity>
        </View></View>
      </Modal>
    </View>
  );
}
