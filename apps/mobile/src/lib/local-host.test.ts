import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchLocalMe,
  fetchLocalScorecard,
  LOCAL_SESSION_STORAGE_KEY,
  loginLocalHost,
  logoutLocalHost,
  parseLocalMe,
  parseLocalPlayer,
  parseLocalScorecard,
  parseStoredLocalSession,
  readLocalHostConfig,
  saveLocalScorecard,
  serializeStoredLocalSession,
} from "./local-host";

const HOST_URL = "http://192.168.1.142:54321";
const ORIGINAL_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;

function setHostUrl(value: string | null) {
  if (value === null) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  else process.env.EXPO_PUBLIC_SUPABASE_URL = value;
}

const PLAYER = {
  id: "sample-p1",
  name: "Sample Player A",
  email: "a@sample.local",
  homeCourse: "Sample Golf Club",
  index: 12.4,
  flight: "Class A",
  category: "Sample",
};

const EVENT = {
  id: "sample-club-championship",
  name: "Sample Club Championship",
  venue: "Sample Golf Club",
  dates: ["2027-02-13"],
};

const ENTRY = {
  tournamentId: "sample-club-championship",
  dayNumber: 1,
  date: "2027-02-13",
  teeTime: "07:00",
  startHole: 1,
  flight: "Class A",
  playingHandicap: 12,
  partners: [{ name: "Sample Player B" }],
};

function holesWith(strokes: readonly (number | null)[] = []): Record<string, unknown>[] {
  return Array.from({ length: 18 }, (_, index) => ({
    number: index + 1,
    par: 4,
    strokeIndex: index + 1,
    strokes: strokes[index] ?? null,
  }));
}

function cardPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    tournamentId: "sample-club-championship",
    roundId: "sample-round-1",
    dayNumber: 1,
    playDate: "2027-02-13",
    status: "draft",
    holes: holesWith(),
    gross: null,
    toPar: null,
    ...overrides,
  };
}

interface StubResponse {
  status: number;
  body?: unknown;
  text?: string;
  reject?: Error;
}

function stubFetch(response: StubResponse) {
  const calls: { url: string; init: Parameters<typeof fetch>[1] }[] = [];
  const fetchMock = vi.fn(
    async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      calls.push({ url: String(input), init });
      if (response.reject) throw response.reject;
      const text =
        response.text !== undefined
          ? response.text
          : response.body === undefined
            ? ""
            : JSON.stringify(response.body);
      return new Response(text, { status: response.status });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

afterEach(() => {
  vi.unstubAllGlobals();
  setHostUrl(ORIGINAL_URL ?? null);
});

describe("readLocalHostConfig", () => {
  it("accepts an http or https URL and trims trailing slashes", () => {
    setHostUrl("http://192.168.1.142:54321///");
    expect(readLocalHostConfig()).toEqual({ url: "http://192.168.1.142:54321" });
    setHostUrl("https://localhost:54321");
    expect(readLocalHostConfig()).toEqual({ url: "https://localhost:54321" });
  });

  it("returns null when missing, blank or not an http(s) URL", () => {
    setHostUrl(null);
    expect(readLocalHostConfig()).toBeNull();
    setHostUrl("   ");
    expect(readLocalHostConfig()).toBeNull();
    setHostUrl("ftp://192.168.1.142:54321");
    expect(readLocalHostConfig()).toBeNull();
    setHostUrl("not a url");
    expect(readLocalHostConfig()).toBeNull();
  });
});

describe("local host requests", () => {
  it("makes no request when the env is missing and reports not-configured", async () => {
    setHostUrl(null);
    const { fetchMock } = stubFetch({ status: 200, body: {} });
    const result = await loginLocalHost("a@sample.local", "1111");
    expect(result).toEqual({
      ok: false,
      error: {
        kind: "not-configured",
        message: "The laptop local host is not configured in this build.",
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs in with JSON credentials and parses the token and player", async () => {
    setHostUrl(HOST_URL);
    const { calls } = stubFetch({ status: 200, body: { token: "tok-1", player: PLAYER } });
    const result = await loginLocalHost("a@sample.local", "1111");
    expect(result).toEqual({ ok: true, value: { token: "tok-1", player: PLAYER } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${HOST_URL}/local/login`);
    expect(calls[0]?.init?.method).toBe("POST");
    expect(calls[0]?.init?.headers).toEqual({
      "Content-Type": "application/json",
      Accept: "application/json",
    });
    expect(calls[0]?.init?.body).toBe(JSON.stringify({ email: "a@sample.local", pin: "1111" }));
  });

  it("maps a 401 login to invalid-credentials and a network failure to unreachable", async () => {
    setHostUrl(HOST_URL);
    stubFetch({ status: 401, body: { error: "invalid_credentials" } });
    const denied = await loginLocalHost("a@sample.local", "0000");
    expect(denied.ok).toBe(false);
    if (!denied.ok) {
      expect(denied.error.kind).toBe("invalid-credentials");
      expect(denied.error.status).toBe(401);
    }

    stubFetch({ status: 0, reject: new Error("Network request failed") });
    const offline = await loginLocalHost("a@sample.local", "1111");
    expect(offline.ok).toBe(false);
    if (!offline.ok) expect(offline.error.kind).toBe("unreachable");
  });

  it("reports unreadable or malformed success bodies as invalid-response", async () => {
    setHostUrl(HOST_URL);
    stubFetch({ status: 200, text: "not json" });
    const unreadable = await loginLocalHost("a@sample.local", "1111");
    expect(unreadable.ok).toBe(false);
    if (!unreadable.ok) expect(unreadable.error.kind).toBe("invalid-response");

    stubFetch({ status: 200, body: { token: "tok-1" } });
    const missingPlayer = await loginLocalHost("a@sample.local", "1111");
    expect(missingPlayer.ok).toBe(false);
    if (!missingPlayer.ok) expect(missingPlayer.error.kind).toBe("invalid-response");
  });

  it("reads /local/me with the bearer token and parses event and entry", async () => {
    setHostUrl(HOST_URL);
    const { calls } = stubFetch({
      status: 200,
      body: { player: PLAYER, event: EVENT, entry: ENTRY },
    });
    const result = await fetchLocalMe("tok-1");
    expect(result).toEqual({
      ok: true,
      value: { player: PLAYER, event: EVENT, entry: ENTRY },
    });
    expect(calls[0]?.url).toBe(`${HOST_URL}/local/me`);
    expect(calls[0]?.init?.method).toBe("GET");
    expect(calls[0]?.init?.headers).toEqual({
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: "Bearer tok-1",
    });
    expect(calls[0]?.init?.body).toBeUndefined();
  });

  it("parses null event and entry and maps 401 /local/me to unauthorized", async () => {
    setHostUrl(HOST_URL);
    stubFetch({ status: 200, body: { player: PLAYER, event: null, entry: null } });
    const empty = await fetchLocalMe("tok-1");
    expect(empty).toEqual({ ok: true, value: { player: PLAYER, event: null, entry: null } });

    stubFetch({ status: 401, body: { error: "unauthorized" } });
    const expired = await fetchLocalMe("tok-expired");
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.error.kind).toBe("unauthorized");
  });

  it("fetches /local/scorecard with encoded query parameters", async () => {
    setHostUrl(HOST_URL);
    const body = cardPayload({ status: "submitted", gross: 72, toPar: 0 });
    const { calls } = stubFetch({ status: 200, body });
    const result = await fetchLocalScorecard("tok-1", "sample/club", 1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("submitted");
      expect(result.value.holes).toHaveLength(18);
      expect(result.value.gross).toBe(72);
      expect(result.value.toPar).toBe(0);
    }
    expect(calls[0]?.url).toBe(
      `${HOST_URL}/local/scorecard?tournamentId=sample%2Fclub&dayNumber=1`,
    );
    expect(calls[0]?.init?.headers).toMatchObject({ Authorization: "Bearer tok-1" });
  });

  it("rejects a scorecard that is not 18 readable holes", async () => {
    setHostUrl(HOST_URL);
    stubFetch({ status: 200, body: cardPayload({ holes: holesWith().slice(0, 17) }) });
    const short = await fetchLocalScorecard("tok-1", "sample-club-championship", 1);
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.error.kind).toBe("invalid-response");

    stubFetch({ status: 200, body: cardPayload({ status: "official" }) });
    const badStatus = await fetchLocalScorecard("tok-1", "sample-club-championship", 1);
    expect(badStatus.ok).toBe(false);
    if (!badStatus.ok) expect(badStatus.error.kind).toBe("invalid-response");
  });

  it("saves a draft or submission with the exact contract body", async () => {
    setHostUrl(HOST_URL);
    const holes = Array.from({ length: 18 }, (_, index) => ({
      number: index + 1,
      strokes: index === 0 ? 5 : null,
    }));
    const saved = cardPayload({ status: "submitted", gross: 5, toPar: 1, holes: holesWith([5]) });
    const { calls } = stubFetch({ status: 200, body: saved });
    const result = await saveLocalScorecard("tok-1", {
      tournamentId: "sample-club-championship",
      dayNumber: 1,
      submit: true,
      holes,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("submitted");
    expect(calls[0]?.url).toBe(`${HOST_URL}/local/scorecard`);
    expect(calls[0]?.init?.method).toBe("POST");
    expect(calls[0]?.init?.headers).toMatchObject({ Authorization: "Bearer tok-1" });
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      tournamentId: "sample-club-championship",
      dayNumber: 1,
      submit: true,
      holes,
    });
  });

  it("logs out with the bearer token and validates the ok response", async () => {
    setHostUrl(HOST_URL);
    const { calls } = stubFetch({ status: 200, body: { ok: true } });
    const result = await logoutLocalHost("tok-1");
    expect(result).toEqual({ ok: true, value: { ok: true } });
    expect(calls[0]?.url).toBe(`${HOST_URL}/local/logout`);
    expect(calls[0]?.init?.method).toBe("POST");
    expect(calls[0]?.init?.headers).toMatchObject({ Authorization: "Bearer tok-1" });

    stubFetch({ status: 200, body: { ok: false } });
    const bad = await logoutLocalHost("tok-1");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.kind).toBe("invalid-response");

    stubFetch({ status: 401, body: { error: "unauthorized" } });
    const expired = await logoutLocalHost("tok-1");
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.error.kind).toBe("unauthorized");
  });
});

describe("parsers and stored session", () => {
  it("keeps nullable player fields and rejects wrongly typed values", () => {
    expect(
      parseLocalPlayer({
        id: "p1",
        name: "Sample Player A",
        email: "a@sample.local",
        homeCourse: null,
        index: null,
        flight: null,
        category: null,
      }),
    ).toEqual({
      id: "p1",
      name: "Sample Player A",
      email: "a@sample.local",
      homeCourse: null,
      index: null,
      flight: null,
      category: null,
    });
    expect(parseLocalPlayer({ ...PLAYER, index: "12.4" })).toBeNull();
    expect(parseLocalPlayer({ ...PLAYER, name: "  " })).toBeNull();
    expect(parseLocalPlayer(null)).toBeNull();
  });

  it("rejects an entry with malformed partners", () => {
    expect(parseLocalMe({ player: PLAYER, event: EVENT, entry: ENTRY })?.entry?.partners).toEqual([
      { name: "Sample Player B" },
    ]);
    expect(
      parseLocalMe({ player: PLAYER, event: EVENT, entry: { ...ENTRY, partners: "none" } }),
    ).toBeNull();
    expect(
      parseLocalMe({ player: PLAYER, event: EVENT, entry: { ...ENTRY, partners: [{}] } }),
    ).toBeNull();
  });

  it("rejects a scorecard with fractional strokes or non-integer stroke index", () => {
    const fractional = cardPayload();
    const holes = holesWith([4]);
    holes[0] = { ...holes[0], strokes: 4.5 };
    fractional.holes = holes;
    expect(parseLocalScorecard(fractional)).toBeNull();

    const badIndex = cardPayload();
    const badHoles = holesWith();
    badHoles[0] = { ...badHoles[0], strokeIndex: 1.5 };
    badIndex.holes = badHoles;
    expect(parseLocalScorecard(badIndex)).toBeNull();
  });

  it("round-trips the stored session and treats corrupt storage as signed out", () => {
    expect(LOCAL_SESSION_STORAGE_KEY).toBe("teeline.local.session.v1");
    const raw = serializeStoredLocalSession({ token: "tok-1", player: PLAYER });
    expect(parseStoredLocalSession(raw)).toEqual({ token: "tok-1", player: PLAYER });
    expect(parseStoredLocalSession(null)).toBeNull();
    expect(parseStoredLocalSession("")).toBeNull();
    expect(parseStoredLocalSession("{not json")).toBeNull();
    expect(parseStoredLocalSession(JSON.stringify({ token: "tok-1" }))).toBeNull();
    expect(parseStoredLocalSession(JSON.stringify({ token: "", player: PLAYER }))).toBeNull();
  });
});
