import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Modal, Alert, TouchableWithoutFeedback, ScrollView } from "react-native";
import { faNum, parsePrice, JMONTHS, faDate } from "./theme";
import { isValidJDate, jalaliToGreg, gregToJalali, todayJalali, jalaliMonthLengthJy, monthStartOffset } from "./jdate";
import { isOnline, apiErrorFa } from "./api";

export function Empty({ styles, text }) {
  return <View style={[styles.center, { alignItems: "stretch" }]}><Text style={[styles.font, { textAlign: "right", width: "100%" }]}>{text}</Text></View>;
}

export function FAB({ styles, onPress, label }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.fab}>
      <Text style={styles.fabTxt}>{label || "+"}</Text>
    </TouchableOpacity>
  );
}

export async function withApi(fn, reload) {
  try {
    if (!(await isOnline())) { Alert.alert("خطا", "اینترنت وصل نیست."); return false; }
    await fn();
    await reload();
    return true;
  } catch (e) {
    if (e.message === "AUTH" || e.message === "NO_AUTH") Alert.alert("خطا", "نشست منقضی شده؛ دوباره وارد شو.");
    else Alert.alert("خطا", apiErrorFa(e));
    return false;
  }
}

export function confirmDel(title, msg, onYes) {
  Alert.alert(title, msg, [
    { text: "انصراف", style: "cancel" },
    { text: "حذف", style: "destructive", onPress: onYes },
  ]);
}

export const parseNum = (s) => {
  if (typeof s === "number") return s;
  if (!s) return 0;
  // ارقام فارسی/عربی به انگلیسی + قبول ممیز با «.» یا «/» یا «٫»
  const en = String(s)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[\/٫]/g, ".")
    .replace(/[^0-9.]/g, "");
  const v = parseFloat(en);
  return isNaN(v) ? 0 : v;
};

// مودال با بستن با تپ بیرون
export function ModalShell({ styles, visible, onClose, children, fade }) {
  return (
    <Modal visible={visible} transparent animationType={fade ? "fade" : "slide"} onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={styles.modalBg}>
        <TouchableWithoutFeedback>
          <View style={styles.modal}>{children}</View>
        </TouchableWithoutFeedback>
      </TouchableOpacity>
    </Modal>
  );
}

export function FieldModal({ styles, visible, title, onCancel, onSave, saveLabel, children }) {
  return (
    <ModalShell styles={styles} visible={visible} onClose={onCancel}>
      <Text style={styles.modalTitle}>{title}</Text>
      {children}
      <View style={styles.modalRow}>
        <TouchableOpacity onPress={onSave} style={[styles.btnMain, { flex: 1 }]}><Text style={styles.btnMainTxt}>{saveLabel || "ذخیره"}</Text></TouchableOpacity>
        <TouchableOpacity onPress={onCancel} style={[styles.btnGhost, { flex: 1 }]}><Text style={styles.btnGhostTxt}>انصراف</Text></TouchableOpacity>
      </View>
    </ModalShell>
  );
}

const toEnDigits = (s) => String(s)
  .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
  .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
  .replace(/[\/٫]/g, ".");

// ورودی مبلغ با جداکننده هزارگان؛ با decimal=true ممیز اعشاری هم قبول می‌کند (مثل 2.44 گرم)
export function NumInput({ styles, T, value, onChange, placeholder, decimal }) {
  const raw = value === null || value === undefined ? "" : toEnDigits(value);
  const grp = raw === "" ? "" : (() => {
    if (!decimal) {
      const d = raw.replace(/[^0-9]/g, "");
      return d === "" ? "" : Number(d).toLocaleString("en-US");
    }
    const parts = raw.split(".");
    const ip = parts[0] || "";
    const fp = parts.length > 1 ? parts.slice(1).join("") : undefined;
    const gi = ip.replace(/[^0-9]/g, "");
    const giFmt = gi === "" ? "" : Number(gi).toLocaleString("en-US");
    return fp !== undefined ? `${giFmt === "" ? "0" : giFmt}.${fp.replace(/[^0-9]/g, "").slice(0, 3)}` : giFmt;
  })();
  return (
    <TextInput value={grp} onChangeText={(t) => {
      const n = toEnDigits(t);
      if (!decimal) return onChange(n.replace(/[^0-9]/g, ""));
      const cleaned = n.replace(/[^0-9.]/g, "");
      const i = cleaned.indexOf(".");
      // فقط اولین ممیز نگه داشته می‌شود
      onChange(i === -1 ? cleaned : cleaned.slice(0, i + 1) + cleaned.slice(i + 1).replace(/\./g, ""));
    }}
      keyboardType={decimal ? "decimal-pad" : "numeric"} placeholder={placeholder} style={styles.input} placeholderTextColor={T.muted} />
  );
}

// دراپ‌داون ساده؛ لیست همان‌جا باز می‌شود (بدون مودال تودرتو که روی اندروید کار نمی‌کند)
export function Dropdown({ styles, T, value, options, onPick, placeholder, allowCustom, customLabel }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const label = (options || []).find((o) => o.v === value)?.l || value || placeholder || "انتخاب کن";
  return (
    <View>
      <TouchableOpacity onPress={() => setOpen(!open)} style={[styles.input, { flexDirection: "row", direction: "rtl", justifyContent: "space-between", alignItems: "center" }]}>
        <Text style={{ flex: 1, color: value ? T.text : T.muted, fontFamily: "Vazirmatn_400Regular", textAlign: "right", writingDirection: "rtl" }}>{label}</Text>
        <Text style={{ color: T.muted }}>{open ? "▴" : "▾"}</Text>
      </TouchableOpacity>
      {open && (
        <View style={{ marginTop: 6, borderWidth: 1, borderColor: T.border, borderRadius: 12, backgroundColor: T.card, overflow: "hidden" }}>
          <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
            {(options || []).map((item) => (
              <TouchableOpacity key={String(item.v)} onPress={() => { onPick(item.v); setOpen(false); }}
                style={[{ paddingVertical: 11, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: T.border }, value === item.v && { backgroundColor: T.pastel }]}>
                <Text style={[styles.font, { fontFamily: value === item.v ? "Vazirmatn_700Bold" : "Vazirmatn_400Regular", textAlign: "right", width: "100%" }]}>{item.l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {allowCustom && (
            <View style={{ flexDirection: "row", direction: "rtl", gap: 8, padding: 8 }}>
              <TextInput value={custom} onChangeText={setCustom} placeholder={customLabel || "مورد جدید..."}
                style={[styles.input, { flex: 1 }]} placeholderTextColor={T.muted} />
              <TouchableOpacity onPress={() => { if (custom.trim()) { onPick(custom.trim()); setCustom(""); setOpen(false); } }} style={[styles.btnMain, { flex: 0, paddingHorizontal: 18 }]}>
                <Text style={styles.btnMainTxt}>+</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// انتخاب تاریخ شمسی؛ تقویم همان‌جا باز می‌شود (بدون مودال تودرتو)
export function JalaliPicker({ styles, T, value, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const init = () => { try { return gregToJalali(value || todayStr()); } catch { return todayJalali(); } };
  const [jy, setJy] = useState(init().jy);
  const [jm, setJm] = useState(init().jm);
  const openIt = () => { if (open) { setOpen(false); return; } const j = init(); setJy(j.jy); setJm(j.jm); setOpen(true); };
  const dim = jalaliMonthLengthJy(jy, jm);
  const offset = monthStartOffset(jy, jm);
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);
  const selJ = (() => { try { return gregToJalali(value); } catch { return null; } })();
  return (
    <View>
      <TouchableOpacity onPress={openIt} style={[styles.input, { flexDirection: "row", direction: "rtl", justifyContent: "space-between", alignItems: "center" }]}>
        <Text style={{ flex: 1, color: value ? T.text : T.muted, fontFamily: "Vazirmatn_400Regular", textAlign: "right", writingDirection: "rtl" }}>{value ? faDate(value) : (placeholder || "انتخاب تاریخ")}</Text>
        <Text style={{ color: T.muted }}>📅</Text>
      </TouchableOpacity>
      {open && (
        <View style={[styles.calGrid, { marginTop: 6 }]}>
          <View style={{ flexDirection: "row", direction: "rtl", justifyContent: "space-between", alignItems: "center", width: "100%", paddingVertical: 4 }}>
            <TouchableOpacity onPress={() => { const n = jm === 1 ? [jy - 1, 12] : [jy, jm - 1]; setJy(n[0]); setJm(n[1]); }} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} style={{ minWidth: 48, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Text style={[styles.font, { fontSize: 26, color: T.gilasi }]}>›</Text></TouchableOpacity>
            <Text style={[styles.cardTitle, { fontSize: 16, textAlign: "center" }]}>{JMONTHS[jm - 1]} {String(jy)}</Text>
            <TouchableOpacity onPress={() => { const n = jm === 12 ? [jy + 1, 1] : [jy, jm + 1]; setJy(n[0]); setJm(n[1]); }} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }} style={{ minWidth: 48, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Text style={[styles.font, { fontSize: 26, color: T.gilasi }]}>‹</Text></TouchableOpacity>
          </View>
          {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((w) => (
            <View key={w} style={{ width: "14.28%", alignItems: "center", paddingVertical: 2 }}>
              <Text style={styles.calNumHead}>{w}</Text>
            </View>
          ))}
          {cells.map((d, idx) => d === null ? <View key={"b" + idx} style={styles.calCell} /> : (
            <TouchableOpacity key={d} onPress={() => { onChange(jalaliToGreg(jy, jm, d)); setOpen(false); }}
              style={[styles.calCell, selJ && selJ.jy === jy && selJ.jm === jm && selJ.jd === d && styles.calCellSel]}>
              <Text style={[styles.calNum, selJ && selJ.jy === jy && selJ.jm === jm && selJ.jd === d && styles.calCellSelTxt]}>{faNum(d)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
