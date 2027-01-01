import AsyncStorage from "@react-native-async-storage/async-storage";
import { isOnboardingComplete, ONBOARDING_DONE_VALUE, ONBOARDING_STORAGE_KEY } from "./onboarding";

/**
 * Upper bound for reading the stored onboarding flag. A slow or broken store is treated as
 * "unknown", which shows onboarding, instead of holding the app on the native splash forever.
 */
export const ONBOARDING_READ_TIMEOUT_MS = 1500;

function readWithTimeout(getItem: Promise<string | null>, ms: number): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, ms);
    getItem.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/**
 * Reads whether onboarding was completed. Any read failure, timeout or unexpected value is
 * treated as "not completed", so the first-run guide is shown when the state is unknown.
 */
export async function readOnboardingCompleted(): Promise<boolean> {
  try {
    const stored = await readWithTimeout(
      AsyncStorage.getItem(ONBOARDING_STORAGE_KEY),
      ONBOARDING_READ_TIMEOUT_MS,
    );
    return isOnboardingComplete(stored);
  } catch {
    return false;
  }
}

/**
 * Persists the completed marker. A write failure is reported as `false` but never thrown, so a
 * broken store does not block the app; onboarding will simply be offered again next launch.
 */
export async function writeOnboardingCompleted(): Promise<boolean> {
  try {
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, ONBOARDING_DONE_VALUE);
    return true;
  } catch {
    return false;
  }
}
