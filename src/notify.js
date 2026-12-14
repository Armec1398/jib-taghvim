import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { addDaysGreg, todayGreg } from "./jdate";
import { faNum, faDate } from "./theme";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const K_EN = "ash_rem_on";
const K_DAYS = "ash_rem_days";
const K_HOUR = "ash_rem_hour";

export async function getRemCfg() {
  const on = (await SecureStore.getItemAsync(K_EN)) === "1";
  const days = parseInt((await SecureStore.getItemAsync(K_DAYS)) || "2", 10);
  const hour = parseInt((await SecureStore.getItemAsync(K_HOUR)) || "21", 10);
  return { on, days: isNaN(days) ? 2 : days, hour: isNaN(hour) ? 21 : hour };
}
export async function remindersEnabled() { return (await getRemCfg()).on; }
export async function reminderHour() { return (await getRemCfg()).hour; }

export async function requestReminderPermission() {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

async function ensureChannel() {
  try {
    await Notifications.setNotificationChannelAsync("reminders", {
      name: "یادآورها",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  } catch {}
}

// یادآور تکی برای هر قسط/درآمد/خرج، N روز زودتر ساعت H
export async function rescheduleAll(allData, cfg) {
  const { installments, incomes, expenses } = allData;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!cfg.on) {
    await SecureStore.setItemAsync(K_EN, "0");
    return { scheduled: 0 };
  }
  await ensureChannel();
  await SecureStore.setItemAsync(K_EN, "1");
  await SecureStore.setItemAsync(K_DAYS, String(cfg.days));
  await SecureStore.setItemAsync(K_HOUR, String(cfg.hour));
  const today = todayGreg();
  const jobs = [];
  const push = (date, title, body) => {
    if (!date || date < today) return;
    jobs.push({ date, title, body });
  };
  for (const it of installments || []) {
    if (it.status === "paid" || !it.due_date) continue;
    const d = addDaysGreg(it.due_date, -cfg.days);
    if (d >= today) push(d, "یادآور قسط", `${it.title} — ${faNum(it.amount || 0)} تومان (سررسید ${faDate(it.due_date)})`);
  }
  for (const it of incomes || []) {
    if (!it.date || it.date < today) continue;
    const d = addDaysGreg(it.date, -cfg.days);
    if (d >= today) push(d, "یادآور درآمد", `${it.title} — ${faNum(it.amount || 0)} تومان (${faDate(it.date)})`);
  }
  for (const it of expenses || []) {
    if (!it.date || it.date < today) continue;
    const d = addDaysGreg(it.date, -cfg.days);
    if (d >= today) push(d, "یادآور خرج", `${it.title} — ${faNum(it.amount || 0)} تومان (${faDate(it.date)})`);
  }
  jobs.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let n = 0;
  for (const j of jobs.slice(0, 25)) {
    const [y, mo, dd] = j.date.split("-").map(Number);
    const when = new Date(y, mo - 1, dd, cfg.hour, 0, 0);
    if (when.getTime() < Date.now() - 60000) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: j.title, body: j.body },
      trigger: when,
    }).catch(() => {});
    n++;
  }
  return { scheduled: n };
}

export async function disableReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await SecureStore.setItemAsync(K_EN, "0");
}
