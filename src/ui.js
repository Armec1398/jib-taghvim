import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Modal, Alert } from "react-native";
import { faNum, parsePrice } from "./theme";
import { isValidJDate, jalaliToGreg, gregToJalali, todayGreg, faJMonth } from "./jdate";
import { isOnline, apiErrorFa } from "./api";

export function Empty({ styles, text }) {
  return <View style={styles.center}><Text style={styles.font}>{text}</Text></View>;
}

export function FAB({ styles, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.fab}>
      <Text style={{ color: "#fff", fontSize: 28, marginTop: -3 }}>+</Text>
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
  const en = String(s).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[^0-9.]/g, "");
  const v = parseFloat(en);
  return isNaN(v) ? 0 : v;
};

// ورودی تاریخ شمسی: سه عدد سال/ماه/روز
export function JalaliDateInput({ T, styles, value, onChange }) {
  const init = () => {
    try {
      const j = gregToJalali(value || todayGreg());
      return [String(j.jy), String(j.jm), String(j.jd)];
    } catch { return ["1405", "1", "1"]; }
  };
  const [sy, sm, sd] = init();
  const [yy, setYy] = useState(sy);
  const [mm, setMm] = useState(sm);
  const [dd, setDd] = useState(sd);
  useEffect(() => {
    const a = init();
    setYy(a[0]); setMm(a[1]); setDd(a[2]);
  }, [value]);
  const apply = (y, m, d) => {
    const jy = parseInt(y, 10), jm = parseInt(m, 10), jd = parseInt(d, 10);
    if (isValidJDate(jy, jm, jd)) onChange(jalaliToGreg(jy, jm, jd));
  };
  const mn = parseInt(mm, 10) >= 1 && parseInt(mm, 10) <= 12 ? faJMonth(parseInt(mm, 10)) : "";
  return (
    <View>
      <View style={{ flexDirection: "row-reverse", gap: 8 }}>
        <View style={{ flex: 1.2 }}>
          <Text style={styles.lbl}>سال</Text>
          <TextInput value={yy} onChangeText={(t) => { setYy(t); apply(t, mm, dd); }} keyboardType="numeric" style={styles.input} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.lbl}>ماه {mn ? `(${mn})` : ""}</Text>
          <TextInput value={mm} onChangeText={(t) => { setMm(t); apply(yy, t, dd); }} keyboardType="numeric" style={styles.input} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.lbl}>روز</Text>
          <TextInput value={dd} onChangeText={(t) => { setDd(t); apply(yy, mm, t); }} keyboardType="numeric" style={styles.input} />
        </View>
      </View>
      <TouchableOpacity
        onPress={() => { const t = todayGreg(); const j = gregToJalali(t); setYy(String(j.jy)); setMm(String(j.jm)); setDd(String(j.jd)); onChange(t); }}
        style={[styles.btnGhost, { marginTop: 8 }]}>
        <Text style={styles.btnGhostTxt}>امروز</Text>
      </TouchableOpacity>
    </View>
  );
}

export function FieldModal({ styles, visible, title, onCancel, onSave, saveLabel, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalBg}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{title}</Text>
          {children}
          <View style={styles.modalRow}>
            <TouchableOpacity onPress={onCancel} style={styles.btnGhost}><Text style={styles.btnGhostTxt}>انصراف</Text></TouchableOpacity>
            <TouchableOpacity onPress={onSave} style={styles.btnMain}><Text style={styles.btnMainTxt}>{saveLabel || "ذخیره در سرور"}</Text></TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
