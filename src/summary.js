import { faNum, faToman } from "./theme";
import { todayGreg } from "./jdate";

export function calcFinance(items) {
  let total = 0, paid = 0;
  const byMethod = { cash: 0, check: 0, snapppay: 0, digipay: 0 };
  for (const it of (items || [])) {
    const t = Number(it.price || 0);
    total += t;
    let p = Number(it.paidAmount ?? (it.status === "bought" ? t : 0));
    if (p > t) p = t;
    paid += p;
    if (it.payMethod && byMethod[it.payMethod] !== undefined) byMethod[it.payMethod] += t;
  }
  return { total, paid, remain: total - paid, byMethod };
}

// متن یادآور روزانه: مانده خرید + ضروری‌های نخریده + قسط‌های امروز
export function summaryText(dbState, installments) {
  const f = calcFinance(dbState.items);
  const essential = (dbState.items || []).filter((i) => i.priority === "essential" && i.status !== "bought").length;
  const today = todayGreg();
  const dueToday = (installments || []).filter((i) => i.due_date === today && i.status !== "paid");
  const dueSum = dueToday.reduce((s, i) => s + Number(i.amount || 0), 0);
  let s = `مانده خرید: ${faToman(f.remain)} • ${faNum(essential)} ضروری مانده`;
  if (dueToday.length) s += ` • امروز ${faNum(dueToday.length)} قسط (${faToman(dueSum)})`;
  return s;
}
