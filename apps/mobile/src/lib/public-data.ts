/**
 * Anonymous, read-only access to the published Supabase RPCs.
 *
 * Only the public/anon-safe functions are called, with the `apikey` and bearer anon key. No
 * service-role key, no user session, no private table read and no write path exist here. When the
 * two EXPO_PUBLIC_* environment variables are missing the app makes no network request and every
 * guest screen shows its honest "not connected" state.
 */

export interface PublicSupabaseConfig {
  url: string;
  anonKey: string;
}

/** Reads the public Supabase settings from Expo's inlined EXPO_PUBLIC_* variables. */
export function readPublicSupabaseConfig(): PublicSupabaseConfig | null {
  const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!rawUrl || !anonKey) return null;
  let url: string;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    url = rawUrl.replace(/\/+$/, "");
  } catch {
    return null;
  }
  return { url, anonKey };
}

export type RpcOutcome =
  | { ok: true; data: unknown }
  | { ok: false; kind: "not-configured" }
  | { ok: false; kind: "missing-function"; message: string }
  | { ok: false; kind: "unreachable"; message: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function errorMessageOf(body: unknown, fallback: string): string {
  const record = asRecord(body);
  if (record) {
    if (typeof record.message === "string" && record.message.trim() !== "") {
      return record.message.trim();
    }
    if (typeof record.error_description === "string" && record.error_description.trim() !== "") {
      return record.error_description.trim();
    }
  }
  return fallback;
}

function isMissingFunctionError(status: number, body: unknown, message: string): boolean {
  const record = asRecord(body);
  const code = record && typeof record.code === "string" ? record.code : "";
  if (code === "PGRST202") return true;
  if (/could not find the function/i.test(message)) return true;
  return status === 404 && /function/i.test(message);
}

/**
 * Calls one public RPC with a JSON body (`p_tournament`, etc.). A missing function is reported
 * separately from a real failure so the caller can fall back or show its documented state.
 */
export async function callPublicRpc(
  fn: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<RpcOutcome> {
  const config = readPublicSupabaseConfig();
  if (!config) return { ok: false, kind: "not-configured" };

  let response: Response;
  try {
    response = await fetch(`${config.url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(args),
      signal,
    });
  } catch (error) {
    return {
      ok: false,
      kind: "unreachable",
      message: error instanceof Error ? error.message : "Network request failed",
    };
  }

  let bodyText = "";
  try {
    bodyText = await response.text();
  } catch {
    bodyText = "";
  }

  let body: unknown = null;
  if (bodyText.trim() !== "") {
    try {
      body = JSON.parse(bodyText) as unknown;
    } catch {
      if (response.ok) {
        return {
          ok: false,
          kind: "unreachable",
          message: "The server returned an unreadable response.",
        };
      }
      body = null;
    }
  }

  if (!response.ok) {
    const message = errorMessageOf(body, `Request failed (${response.status})`);
    if (isMissingFunctionError(response.status, body, message)) {
      return { ok: false, kind: "missing-function", message };
    }
    return { ok: false, kind: "unreachable", message };
  }

  return { ok: true, data: body };
}
