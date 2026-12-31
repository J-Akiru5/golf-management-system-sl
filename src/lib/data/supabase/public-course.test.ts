import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/types";
import { loadPublicCourseHoles } from "./public-course";

type RpcCall = { fn: string; args: unknown };
type RpcResult = { data: unknown; error: { code?: string; message?: string } | null };

function fakeClient(calls: RpcCall[], answer: RpcResult): SupabaseClient<Database> {
  return {
    rpc: async (fn: string, args: unknown) => {
      calls.push({ fn, args });
      return answer;
    },
  } as unknown as SupabaseClient<Database>;
}

const validHoles = Array.from({ length: 18 }, (_, index) => ({
  number: index + 1,
  par: 4,
  strokeIndex: index + 1,
}));

describe("loadPublicCourseHoles", () => {
  it("calls public_course_holes with the event id and parses a confirmed payload", async () => {
    const calls: RpcCall[] = [];
    const client = fakeClient(calls, {
      data: {
        tournamentId: "t-1",
        courseName: "Placeholder Course",
        confirmed: true,
        holes: validHoles,
      },
      error: null,
    });

    const result = await loadPublicCourseHoles(client, "t-1");
    expect(calls).toEqual([{ fn: "public_course_holes", args: { p_tournament: "t-1" } }]);
    expect(result.status).toBe("confirmed");
    expect(result.courseName).toBe("Placeholder Course");
    expect(result.holes).toHaveLength(18);
  });

  it("asks for the current event with null when no event is given", async () => {
    const calls: RpcCall[] = [];
    const client = fakeClient(calls, {
      data: { confirmed: false, holes: [] },
      error: null,
    });

    const result = await loadPublicCourseHoles(client);
    expect(calls).toEqual([{ fn: "public_course_holes", args: { p_tournament: null } }]);
    expect(result).toMatchObject({ status: "unconfirmed", holes: [] });
  });

  it("reads a missing function as the unconfirmed state, never invented holes", async () => {
    const unapplied = await loadPublicCourseHoles(
      fakeClient([], {
        data: null,
        error: {
          code: "PGRST202",
          message: "Could not find the function public.public_course_holes",
        },
      }),
      "t-1",
    );
    expect(unapplied).toMatchObject({
      status: "unconfirmed",
      confirmed: false,
      holes: [],
    });

    const messageOnly = await loadPublicCourseHoles(
      fakeClient([], {
        data: null,
        error: { message: "Could not find the function public.public_course_holes(p_tournament)" },
      }),
      "t-1",
    );
    expect(messageOnly.status).toBe("unconfirmed");
  });

  it("surfaces a real database failure so the page can fall back explicitly", async () => {
    await expect(
      loadPublicCourseHoles(
        fakeClient([], {
          data: null,
          error: { code: "42501", message: "permission denied for function" },
        }),
        "t-1",
      ),
    ).rejects.toThrow(/Could not load the course holes: permission denied/);
  });

  it("treats a malformed confirmed payload as unconfirmed", async () => {
    const result = await loadPublicCourseHoles(
      fakeClient([], {
        data: {
          tournamentId: "t-1",
          courseName: "Placeholder Course",
          confirmed: true,
          holes: validHoles.slice(0, 17),
        },
        error: null,
      }),
      "t-1",
    );
    expect(result.status).toBe("unconfirmed");
    expect(result.holes).toEqual([]);
  });
});
