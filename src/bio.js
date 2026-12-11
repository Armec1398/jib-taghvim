import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

const K = "ash_bio";

export async function bioAvailable() {
  try {
    const hw = await LocalAuthentication.hasHardwareAsync();
    if (!hw) return false;
    return await LocalAuthentication.isEnrolledAsync();
  } catch {
    return false;
  }
}

export async function bioEnabled() {
  try {
    return (await SecureStore.getItemAsync(K)) === "1";
  } catch {
    return false;
  }
}

export async function setBioEnabled(v) {
  await SecureStore.setItemAsync(K, v ? "1" : "0");
}

export async function bioAuth() {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: "ورود به آشیانه",
      cancelLabel: "انصراف",
      disableDeviceFallback: false,
    });
    return !!r.success;
  } catch {
    return false;
  }
}
