import { toJalaali, toGregorian, jalaaliMonthLength, isValidJalaaliDate } from "jalaali-js";
import { JMONTHS, faDigits } from "./theme";

const pad = (n) => String(n).padStart(2, "0");

export const todayGreg = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const todayJalali = () => {
  const d = new Date();
  const j = toJalaali(d);
  return { jy: j.jy, jm: j.jm, jd: j.jd };
};

export function gregToJalali(greg) {
  const [y, m, d] = greg.split("-").map(Number);
  const j = toJalaali(new Date(y, m - 1, d));
  return { jy: j.jy, jm: j.jm, jd: j.jd };
}

export function jalaliToGreg(jy, jm, jd) {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`;
}

export function isValidJDate(jy, jm, jd) {
  return isValidJalaaliDate(jy, jm, jd);
}

export function jalaliMonthLengthJy(jy, jm) {
  return jalaaliMonthLength(jy, jm);
}

// آفست شروع ماه در گرید شنبه‌شروع: 0=شنبه ... 6=جمعه
export function monthStartOffset(jy, jm) {
  const g = toGregorian(jy, jm, 1);
  const dow = new Date(g.gy, g.gm - 1, g.gd).getDay(); // 0=Sun..6=Sat
  return (dow + 1) % 7;
}

export function addDaysGreg(greg, n) {
  const [y, m, d] = greg.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function diffDaysGreg(a, b) {
  return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
}

export function addMonthsGreg(greg, n) {
  const j = gregToJalali(greg);
  let idx = j.jy * 12 + (j.jm - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  const nd = Math.min(j.jd, jalaliMonthLengthJy(ny, nm));
  return jalaliToGreg(ny, nm, nd);
}

// نقشه روز -> رویدادها برای بازه دلخواه (اقساط، درآمد، خرج)
export function eventsByDate(installments, incomes, expenses, jy, jm) {
  const m = {};
  const put = (g, k, it) => { m[g] = m[g] || { inst: [], inc: [], exp: [] }; m[g][k].push(it); };
  for (const it of installments || []) if (it.due_date) put(it.due_date, "inst", it);
  for (const { date, item } of expandIncomes(incomes, jy, jm)) put(date, "inc", item);
  for (const it of expenses || []) if (it.date) put(it.date, "exp", it);
  return m;
}

export function faJMonth(jm) {
  return JMONTHS[jm - 1] || "";
}

export function faJFull(jy, jm, jd) {
  return `${faDigits(jd)} ${faJMonth(jm)} ${faDigits(jy)}`;
}

// بسط درآمدهای ماهانه در یک ماه شمسی → [{date: 'YYYY-MM-DD', item}]
export function expandIncomes(incomes, jy, jm) {
  const out = [];
  const dim = jalaaliMonthLength(jy, jm);
  const push = (date, item) => out.push({ date, item });
  for (const it of incomes || []) {
    if (!it.date) continue;
    const base = gregToJalali(it.date);
    if (it.repeat === "monthly") {
      const monthsDiff = (jy - base.jy) * 12 + (jm - base.jm);
      if (monthsDiff < 0) continue;
      let until = null;
      if (it.repeat_until) {
        try { until = gregToJalali(it.repeat_until); } catch { until = null; }
      }
      const day = Math.min(base.jd, dim);
      if (until) {
        if (jy > until.jy || (jy === until.jy && jm > until.jm)) continue;
        if (jy === until.jy && jm === until.jm) {
          const u = gregToJalali(it.repeat_until);
          if (day <= u.jd) push(jalaliToGreg(jy, jm, day), it);
        } else {
          push(jalaliToGreg(jy, jm, day), it);
        }
      } else {
        push(jalaliToGreg(jy, jm, day), it);
      }
    } else {
      if (base.jy === jy && base.jm === jm) push(it.date, it);
    }
  }
  return out;
}
