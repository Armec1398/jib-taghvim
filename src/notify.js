import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const K_EN = "jz_rem_on";
const K_HOUR = "jz_rem_hour";

export async function remindersEnabled() {
  return (await SecureStore.getItemAsync(K_EN)) === "1";
}
export async function reminderHour() {
  const h = parseInt((await SecureStore.getItemAsync(K_HOUR)) || "21", 10);
  return isNaN(h) ? 21 : Math.min(23, Math.max(0, h));
}

async function ensureChannel() {
  try {
    await Notifications.setNotificationChannelAsync("reminders", {
      name: "یادآورها",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  } catch {}
}

// متن خلاصه را موقع هر بار تازه‌شدن دیتا دوباره زمان‌بندی می‌کند تا همیشه به‌روز باشد
export async function rescheduleDaily(hour, bodyText) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await ensureChannel();
  await SecureStore.setItemAsync(K_EN, "1");
  await SecureStore.setItemAsync(K_HOUR, String(hour));
  await Notifications.scheduleNotificationAsync({
    content: { title: "یادآور آشیانه", body: bodyText },
    trigger: { hour, minute: 0, repeats: true },
  });
}

export async function disableReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await SecureStore.setItemAsync(K_EN, "0");
}

export async function requestReminderPermission() {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}
