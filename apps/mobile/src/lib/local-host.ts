/**
 * Laptop local host client for the personal sample area (sign-in, tee-off, profile, scorecard).
 *
 * The local host serves JSON endpoints under `${EXPO_PUBLIC_SUPABASE_URL}/local/...`. It is a
 * laptop-hosted SAMPLE club, not the club database and not IGCC's official data. Every response is
 * parsed strictly; a missing or unreadable payload is reported as an honest failure and no value
 * is guessed. When EXPO_PUBLIC_SUPABASE_URL is missing or not a valid http(s) URL, no request is
 * ever made.
 */

export const LOCAL_SESSION_STORAGE_KEY = "teeline.local.session.v1";

export interface LocalHostConfig {
  url: string;
}

/** Reads the local host base URL from Expo's inlined EXPO_PUBLIC_SUPABASE_URL variable. */
export function readLocalHostConfig(): LocalHostConfig | null {
  const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const url = rawUrl.replace(/\/+$/, "");
    if (url === "") return null;
    return { url };
  } catch {
    return null;
  }
}

export interface LocalPlayer {
  id: string;
  name: string;
  email: string;
  homeCourse: string | null;
  index: number | null;
  flight: string | null;
  category: string | null;
}

export interface LocalEvent {
  id: string;
  name: string;
  venue: string | null;
  dates: string[];
}

export interface LocalPartner {
  name: string;
}

export interface LocalEntry {
  tournamentId: string;
  dayNumber: number;
  date: string;
  teeTime: string;
  startHole: number;
  flight: string | null;
  playingHandicap: number | null;
  partners: LocalPartner[];
}

export interface LocalMe {
  player: LocalPlayer;
  event: LocalEvent | null;
  entry: LocalEntry | null;
}

export type LocalScorecardStatus = "draft" | "submitted";

export interface LocalScorecardHole {
  number: number;
  par: number;
  strokeIndex: number;
  strokes: number | null;
}

export interface LocalScorecard {
  tournamentId: string;
  roundId: string;
  dayNumber: number;
  playDate: string;
  status: LocalScorecardStatus;
  holes: LocalScorecardHole[];
  gross: number | null;
  toPar: number | null;
}

export interface LocalSession {
  token: string;
  player: LocalPlayer;
}

export interface LocalScorecardHoleInput {
  number: number;
  strokes: number | null;
}

export interface SaveLocalScorecardInput {
  tournamentId: string;
  dayNumber: number;
  submit: boolean;
  holes: LocalScorecardHoleInput[];
}

export type LocalHostErrorKind =
  | "not-configured"
  | "invalid-credentials"
  | "unauthorized"
  | "unreachable"
  | "invalid-response"
  | "http-error";

export interface LocalHostError {
  kind: LocalHostErrorKind;
  message: string;
  status?: number;
}

export type LocalResult<T> = { ok: true; value: T } | { ok: false; error: LocalHostError };

/* ------------------------------------------------------------------------------------------------
 * Parsing
 * ---------------------------------------------------------------------------------------------- */

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function readNullableString(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  const trimmed = value.trim();
  return { ok: true, value: trimmed === "" ? null : trimmed };
}

function readNullableNumber(value: unknown): { ok: true; value: number | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== "number" || !Number.isFinite(value)) return { ok: false };
  return { ok: true, value };
}

function readNullableInteger(
  value: unknown,
  minimum: number,
): { ok: true; value: number | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum)
    return { ok: false };
  return { ok: true, value };
}

function readInteger(value: unknown, minimum: number): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) return null;
  return value;
}

export function parseLocalPlayer(value: unknown): LocalPlayer | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = readString(record.id);
  const name = readString(record.name);
  const email = readString(record.email);
  if (!id || !name || !email) return null;
  const homeCourse = readNullableString(record.homeCourse);
  const index = readNullableNumber(record.index);
  const flight = readNullableString(record.flight);
  const category = readNullableString(record.category);
  if (!homeCourse.ok || !index.ok || !flight.ok || !category.ok) return null;
  return {
    id,
    name,
    email,
    homeCourse: homeCourse.value,
    index: index.value,
    flight: flight.value,
    category: category.value,
  };
}

export function parseLocalEvent(value: unknown): LocalEvent | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = readString(record.id);
  const name = readString(record.name);
  if (!id || !name) return null;
  const venue = readNullableString(record.venue);
  if (!venue.ok) return null;
  if (!Array.isArray(record.dates)) return null;
  if (!record.dates.every((date): date is string => typeof date === "string")) return null;
  return { id, name, venue: venue.value, dates: [...record.dates] };
}

export function parseLocalEntry(value: unknown): LocalEntry | null {
  const record = asRecord(value);
  if (!record) return null;
  const tournamentId = readString(record.tournamentId);
  const date = readString(record.date);
  const teeTime = readString(record.teeTime);
  const dayNumber = readInteger(record.dayNumber, 1);
  const startHole = readInteger(record.startHole, 1);
  if (!tournamentId || !date || !teeTime || dayNumber === null || startHole === null) return null;
  const flight = readNullableString(record.flight);
  const playingHandicap = readNullableNumber(record.playingHandicap);
  if (!flight.ok || !playingHandicap.ok) return null;
  if (!Array.isArray(record.partners)) return null;
  const partners: LocalPartner[] = [];
  for (const rawPartner of record.partners) {
    const partner = asRecord(rawPartner);
    const name = partner ? readString(partner.name) : null;
    if (!name) return null;
    partners.push({ name });
  }
  return {
    tournamentId,
    dayNumber,
    date,
    teeTime,
    startHole,
    flight: flight.value,
    playingHandicap: playingHandicap.value,
    partners,
  };
}

export function parseLocalMe(value: unknown): LocalMe | null {
  const record = asRecord(value);
  if (!record) return null;
  const player = parseLocalPlayer(record.player);
  if (!player) return null;
  let event: LocalEvent | null = null;
  if (record.event !== null && record.event !== undefined) {
    event = parseLocalEvent(record.event);
    if (!event) return null;
  }
  let entry: LocalEntry | null = null;
  if (record.entry !== null && record.entry !== undefined) {
    entry = parseLocalEntry(record.entry);
    if (!entry) return null;
  }
  return { player, event, entry };
}

export function parseLocalScorecard(value: unknown): LocalScorecard | null {
  const record = asRecord(value);
  if (!record) return null;
  const tournamentId = readString(record.tournamentId);
  const roundId = readString(record.roundId);
  const playDate = readString(record.playDate);
  const dayNumber = readInteger(record.dayNumber, 1);
  if (!tournamentId || !roundId || !playDate || dayNumber === null) return null;
  const status = record.status;
  if (status !== "draft" && status !== "submitted") return null;
  if (!Array.isArray(record.holes) || record.holes.length !== 18) return null;
  const holes: LocalScorecardHole[] = [];
  for (const rawHole of record.holes) {
    const hole = asRecord(rawHole);
    if (!hole) return null;
    const number = readInteger(hole.number, 1);
    const par = readInteger(hole.par, 1);
    const strokeIndex = readInteger(hole.strokeIndex, 1);
    const strokes = readNullableInteger(hole.strokes, 1);
    if (number === null || par === null || strokeIndex === null || !strokes.ok) return null;
    holes.push({ number, par, strokeIndex, strokes: strokes.value });
  }
  const gross = readNullableNumber(record.gross);
  const toPar = readNullableNumber(record.toPar);
  if (!gross.ok || !toPar.ok) return null;
  return {
    tournamentId,
    roundId,
    dayNumber,
    playDate,
    status,
    holes,
    gross: gross.value,
    toPar: toPar.value,
  };
}

export function parseLocalLogin(value: unknown): LocalSession | null {
  const record = asRecord(value);
  if (!record) return null;
  const token = readString(record.token);
  const player = parseLocalPlayer(record.player);
  if (!token || !player) return null;
  return { token, player };
}

/** Stored session JSON uses the same `{ token, player }` shape as the login response. */
export function serializeStoredLocalSession(session: LocalSession): string {
  return JSON.stringify({ token: session.token, player: session.player });
}

/** Any unreadable, corrupt or outdated stored session is treated as signed out. */
export function parseStoredLocalSession(raw: string | null): LocalSession | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  return parseLocalLogin(parsed);
}

/* ------------------------------------------------------------------------------------------------
 * Requests
 * ---------------------------------------------------------------------------------------------- */

interface LocalRequestOptions {
  method: "GET" | "POST";
  token?: string;
  body?: unknown;
  signal?: AbortSignal;
  /** Which failure a 401 maps to; login uses invalid-credentials, everything else unauthorized. */
  unauthorizedKind?: "invalid-credentials" | "unauthorized";
}

type RawResponse =
  | { ok: true; status: number; body: unknown }
  | { ok: false; error: LocalHostError };

function errorMessageFromBody(body: unknown): string | null {
  const record = asRecord(body);
  if (!record) return null;
  if (typeof record.error === "string" && record.error.trim() !== "") return record.error.trim();
  if (typeof record.message === "string" && record.message.trim() !== "")
    return record.message.trim();
  return null;
}

async function localRequest(path: string, options: LocalRequestOptions): Promise<RawResponse> {
  const config = readLocalHostConfig();
  if (!config) {
    return {
      ok: false,
      error: {
        kind: "not-configured",
        message: "The laptop local host is not configured in this build.",
      },
    };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${config.url}${path}`, {
      method: options.method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    return {
      ok: false,
      error: {
        kind: "unreachable",
        message: error instanceof Error ? error.message : "Network request failed",
      },
    };
  }

  let text = "";
  try {
    text = await response.text();
  } catch {
    text = "";
  }

  let body: unknown = undefined;
  if (text.trim() !== "") {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = undefined;
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      const kind =
        options.unauthorizedKind ??
        (asRecord(body)?.error === "invalid_credentials" ? "invalid-credentials" : "unauthorized");
      return {
        ok: false,
        error: {
          kind,
          status: 401,
          message:
            kind === "invalid-credentials"
              ? "The email and PIN did not match a local sample account."
              : "The local host rejected the session token.",
        },
      };
    }
    return {
      ok: false,
      error: {
        kind: "http-error",
        status: response.status,
        message: errorMessageFromBody(body) ?? `The local host returned ${response.status}.`,
      },
    };
  }

  if (body === undefined) {
    return {
      ok: false,
      error: {
        kind: "invalid-response",
        message: "The local host returned an unreadable response.",
      },
    };
  }

  return { ok: true, status: response.status, body };
}

function parseResponse<T>(raw: RawResponse, parse: (value: unknown) => T | null): LocalResult<T> {
  if (!raw.ok) return { ok: false, error: raw.error };
  const value = parse(raw.body);
  if (value === null) {
    return {
      ok: false,
      error: {
        kind: "invalid-response",
        message: "The local host answered with data this app could not read safely.",
      },
    };
  }
  return { ok: true, value };
}

export async function loginLocalHost(
  email: string,
  pin: string,
  signal?: AbortSignal,
): Promise<LocalResult<LocalSession>> {
  const raw = await localRequest("/local/login", {
    method: "POST",
    body: { email, pin },
    signal,
    unauthorizedKind: "invalid-credentials",
  });
  return parseResponse(raw, parseLocalLogin);
}

export async function logoutLocalHost(
  token: string,
  signal?: AbortSignal,
): Promise<LocalResult<{ ok: true }>> {
  const raw = await localRequest("/local/logout", { method: "POST", token, signal });
  if (!raw.ok) return { ok: false, error: raw.error };
  const record = asRecord(raw.body);
  if (!record || record.ok !== true) {
    return {
      ok: false,
      error: {
        kind: "invalid-response",
        message: "The local host could not confirm sign-out.",
      },
    };
  }
  return { ok: true, value: { ok: true } };
}

export async function fetchLocalMe(
  token: string,
  signal?: AbortSignal,
): Promise<LocalResult<LocalMe>> {
  const raw = await localRequest("/local/me", { method: "GET", token, signal });
  return parseResponse(raw, parseLocalMe);
}

export async function fetchLocalScorecard(
  token: string,
  tournamentId: string,
  dayNumber: number,
  signal?: AbortSignal,
): Promise<LocalResult<LocalScorecard>> {
  const query = `?tournamentId=${encodeURIComponent(tournamentId)}&dayNumber=${encodeURIComponent(
    String(dayNumber),
  )}`;
  const raw = await localRequest(`/local/scorecard${query}`, {
    method: "GET",
    token,
    signal,
  });
  return parseResponse(raw, parseLocalScorecard);
}

export async function saveLocalScorecard(
  token: string,
  input: SaveLocalScorecardInput,
  signal?: AbortSignal,
): Promise<LocalResult<LocalScorecard>> {
  const body = {
    tournamentId: input.tournamentId,
    dayNumber: input.dayNumber,
    submit: input.submit,
    holes: input.holes.map((hole) => ({ number: hole.number, strokes: hole.strokes })),
  };
  const raw = await localRequest("/local/scorecard", {
    method: "POST",
    token,
    body,
    signal,
  });
  return parseResponse(raw, parseLocalScorecard);
}
