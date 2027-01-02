import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  LOCAL_SESSION_STORAGE_KEY,
  type LocalSession,
  parseStoredLocalSession,
  serializeStoredLocalSession,
} from "./local-host";

/**
 * Local sample session persistence in AsyncStorage (`teeline.local.session.v1`).
 *
 * This holds a local-host sample token, not production credentials. Every operation is tolerant of
 * storage failures: a broken store behaves as signed out and never blocks the app.
 */

export const SESSION_READ_TIMEOUT_MS = 1500;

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

export async function readStoredLocalSession(): Promise<LocalSession | null> {
  try {
    const stored = await readWithTimeout(
      AsyncStorage.getItem(LOCAL_SESSION_STORAGE_KEY),
      SESSION_READ_TIMEOUT_MS,
    );
    return parseStoredLocalSession(stored);
  } catch {
    return null;
  }
}

export async function writeStoredLocalSession(session: LocalSession): Promise<boolean> {
  try {
    await AsyncStorage.setItem(LOCAL_SESSION_STORAGE_KEY, serializeStoredLocalSession(session));
    return true;
  } catch {
    return false;
  }
}

export async function clearStoredLocalSession(): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(LOCAL_SESSION_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
