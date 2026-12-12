import * as Network from "expo-network";
import * as SecureStore from "expo-secure-store";

export const API_BASE = "https://app.mrezaarmanian.ir/wp-json/ashiane/v1";
export const MEDIA_URL = "https://app.mrezaarmanian.ir/wp-json/wp/v2/media";

const K_USER = "ash_user";
const K_PASS = "ash_pass";

// فقط یوزر و توکن روی گوشی می‌ماند (SecureStore)؛ خود دیتا همیشه از سرور می‌آید
export async function getCreds() {
  const username = await SecureStore.getItemAsync(K_USER);
  const password = await SecureStore.getItemAsync(K_PASS);
  return username && password ? { username, password } : null;
}
export async function saveCreds(username, password) {
  await SecureStore.setItemAsync(K_USER, username.trim());
  await SecureStore.setItemAsync(K_PASS, (password || "").replace(/\s+/g, ""));
}
export async function clearCreds() {
  await SecureStore.deleteItemAsync(K_USER);
  await SecureStore.deleteItemAsync(K_PASS);
}

function b64encode(str) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  let out = "";
  for (let i = 0; i < str.length; i += 3) {
    const a = str.charCodeAt(i), b = i + 1 < str.length ? str.charCodeAt(i + 1) : NaN, c = i + 2 < str.length ? str.charCodeAt(i + 2) : NaN;
    const n = (a << 16) | ((isNaN(b) ? 0 : b) << 8) | (isNaN(c) ? 0 : c);
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63] + (isNaN(b) ? "=" : chars[(n >> 6) & 63]) + (isNaN(c) ? "=" : chars[n & 63]);
  }
  return out;
}

export function apiErrorFa(e) {
  if (!e || !e.message) return "خطای نامشخص";
  if (e.message === "OFFLINE") return "اینترنت وصل نیست.";
  if (e.message === "AUTH") return "نشست منقضی شده؛ دوباره وارد شو.";
  if (e.message.startsWith("HTTP")) return "خطای سرور (" + e.message + ")";
  return e.message;
}

export async function isOnline() {
  try {
    const s = await Network.getNetworkStateAsync();
    return !!(s.isConnected && s.isInternetReachable !== false);
  } catch {
    return true;
  }
}

async function req(method, path, body, authed = true) {
  let headers = { "Content-Type": "application/json" };
  if (authed) {
    const creds = await getCreds();
    if (!creds) throw new Error("NO_AUTH");
    headers.Authorization = "Basic " + b64encode(creds.username + ":" + creds.password);
  }
  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("OFFLINE");
  }
  if (res.status === 401 || res.status === 403) throw new Error("AUTH");
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((j && j.message) || ("HTTP" + res.status));
  return j;
}

const post = (plural, obj) => req("POST", "/" + plural, obj);
const put = (plural, id, obj) => req("PUT", "/" + plural + "/" + id, obj);
const del = (plural, id) => req("DELETE", "/" + plural + "/" + id);

// ---- احراز هویت (عمومی، بدون توکن) ----
export const authApi = {
  register: (username, password, email) =>
    req("POST", "/auth/register", { username, password, email: email || "" }, false),
  login: (username, password) =>
    req("POST", "/auth/login", { username, password }, false),
  forgot: (username) =>
    req("POST", "/auth/forgot", { username }, false),
  changePassword: (new_password) =>
    req("PUT", "/auth/password", { new_password }),
};

export const api = {
  snapshot: () => req("GET", "/snapshot"),
  state: () => req("GET", "/state"),
  addCategory: (name) => post("categories", { name }),
  updateCategory: (id, name) => put("categories", id, { name }),
  deleteCategory: (id) => del("categories", id),
  addSub: (categoryId, name) => post("subs", { categoryId, name }),
  updateSub: (id, name) => put("subs", id, { name }),
  deleteSub: (id) => del("subs", id),
  addItem: (obj) => post("items", obj),
  updateItem: (id, obj) => put("items", id, obj),
  deleteItem: (id) => del("items", id),
  // اقساط
  installments: () => req("GET", "/installments"),
  addInstallment: (obj) => post("installments", obj),
  updateInstallment: (id, obj) => put("installments", id, obj),
  deleteInstallment: (id) => del("installments", id),
  // روش‌های پرداخت
  methods: () => req("GET", "/methods"),
  addMethod: (name) => post("methods", { name }),
  updateMethod: (id, name) => put("methods", id, { name }),
  deleteMethod: (id) => del("methods", id),
  // درآمدها
  incomes: () => req("GET", "/incomes"),
  addIncome: (obj) => post("incomes", obj),
  updateIncome: (id, obj) => put("incomes", id, obj),
  deleteIncome: (id) => del("incomes", id),
  // دارایی‌ها
  assets: () => req("GET", "/assets"),
  addAsset: (obj) => post("assets", obj),
  updateAsset: (id, obj) => put("assets", id, obj),
  deleteAsset: (id) => del("assets", id),
  // خرج‌ها
  expenses: () => req("GET", "/expenses"),
  addExpense: (obj) => post("expenses", obj),
  updateExpense: (id, obj) => put("expenses", id, obj),
  deleteExpense: (id) => del("expenses", id),
  // قیمت‌ها
  prices: () => req("GET", "/prices"),
  setPrice: (key, value) => req("PUT", "/prices", { key, value }),
};

// آپلود عکس محصول / رسید به کتابخانه وردپرس؛ برمی‌گرداند: آدرس فایل
export async function uploadMedia(uri, filename) {
  const creds = await getCreds();
  if (!creds) throw new Error("NO_AUTH");
  const form = new FormData();
  form.append("file", { uri, name: filename || "img.jpg", type: "image/jpeg" });
  let res;
  try {
    res = await fetch(MEDIA_URL, {
      method: "POST",
      headers: { Authorization: "Basic " + b64encode(creds.username + ":" + creds.password) },
      body: form,
    });
  } catch {
    throw new Error("OFFLINE");
  }
  if (res.status === 401 || res.status === 403) throw new Error("AUTH");
  if (!res.ok) throw new Error("HTTP" + res.status);
  const j = await res.json();
  return j.source_url || null;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
