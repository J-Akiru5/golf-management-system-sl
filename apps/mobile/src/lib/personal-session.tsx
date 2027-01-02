import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  fetchLocalMe,
  type LocalHostError,
  type LocalPlayer,
  type LocalResult,
  type LocalSession,
  loginLocalHost,
  logoutLocalHost,
  readLocalHostConfig,
} from "./local-host";
import {
  clearStoredLocalSession,
  readStoredLocalSession,
  writeStoredLocalSession,
} from "./personal-session-storage";

export interface PersonalSessionContextValue {
  /** True once the stored session has been read on launch. */
  ready: boolean;
  session: LocalSession | null;
  /** True when EXPO_PUBLIC_SUPABASE_URL is a usable local host base URL in this build. */
  configured: boolean;
  signIn: (email: string, pin: string) => Promise<LocalResult<LocalSession>>;
  signOut: () => Promise<void>;
  /** Re-reads /local/me to refresh the cached player; a 401 clears the local session. */
  refresh: () => Promise<LocalResult<LocalPlayer>>;
}

const PersonalSessionContext = createContext<PersonalSessionContextValue | null>(null);

/**
 * Personal local sample session provider. It reads `teeline.local.session.v1` from AsyncStorage
 * once on mount, persists a successful `/local/login` session, clears it on sign-out and
 * `refresh()` updates the cached player from `/local/me`. The token is a sample local-host token;
 * this is not the club's production authentication.
 */
export function PersonalSessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<LocalSession | null>(null);
  const sessionRef = useRef<LocalSession | null>(null);

  const applySession = useCallback((next: LocalSession | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  useEffect(() => {
    let active = true;
    void readStoredLocalSession().then((stored) => {
      if (!active) return;
      sessionRef.current = stored;
      setSession(stored);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(
    async (email: string, pin: string): Promise<LocalResult<LocalSession>> => {
      const result = await loginLocalHost(email, pin);
      if (!result.ok) return result;
      applySession(result.value);
      await writeStoredLocalSession(result.value);
      return result;
    },
    [applySession],
  );

  const signOut = useCallback(async (): Promise<void> => {
    const token = sessionRef.current?.token;
    applySession(null);
    await clearStoredLocalSession();
    if (token) {
      // Best-effort server sign-out; local state is already cleared even if the host is gone.
      void logoutLocalHost(token);
    }
  }, [applySession]);

  const refresh = useCallback(async (): Promise<LocalResult<LocalPlayer>> => {
    const current = sessionRef.current;
    if (!current) {
      const error: LocalHostError = {
        kind: "unauthorized",
        message: "No local sample session is active.",
      };
      return { ok: false, error };
    }
    const result = await fetchLocalMe(current.token);
    if (!result.ok) {
      if (result.error.kind === "unauthorized") {
        applySession(null);
        await clearStoredLocalSession();
      }
      return result;
    }
    const next: LocalSession = { token: current.token, player: result.value.player };
    applySession(next);
    await writeStoredLocalSession(next);
    return { ok: true, value: next.player };
  }, [applySession]);

  const configured = useMemo(() => readLocalHostConfig() !== null, []);

  const value = useMemo<PersonalSessionContextValue>(
    () => ({ ready, session, configured, signIn, signOut, refresh }),
    [ready, session, configured, signIn, signOut, refresh],
  );

  return (
    <PersonalSessionContext.Provider value={value}>{children}</PersonalSessionContext.Provider>
  );
}

export function usePersonalSession(): PersonalSessionContextValue {
  const context = useContext(PersonalSessionContext);
  if (!context) {
    throw new Error("usePersonalSession must be used inside PersonalSessionProvider");
  }
  return context;
}
