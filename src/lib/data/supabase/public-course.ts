import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type CourseHoles,
  parseCourseHoles,
  unconfirmedCourseHoles,
} from "@/lib/course/course-explorer";
import type { Database } from "@/lib/supabase/types";

/**
 * The database has not had 20261231000100_public_course_holes.sql yet. PostgREST answers with
 * PGRST202 (or "could not find the function") when a function is missing from its schema cache.
 */
function isMissingFunction(error: { code?: string; message?: string }): boolean {
  return error.code === "PGRST202" || /could not find the function/i.test(error.message ?? "");
}

/**
 * Reads the verified course holes through `public_course_holes(p_tournament)`.
 *
 * The function is additive and may not be applied yet: a missing function returns the honest
 * unconfirmed state, never invented holes. A real database failure is thrown so the page can fall
 * back to the same unconfirmed state without pretending the course itself is unconfirmed.
 */
export async function loadPublicCourseHoles(
  client: SupabaseClient<Database>,
  tournamentId?: string | null,
): Promise<CourseHoles> {
  const { data, error } = await client.rpc("public_course_holes", {
    p_tournament: tournamentId ?? null,
  });
  if (error) {
    if (isMissingFunction(error)) return unconfirmedCourseHoles(tournamentId ?? null);
    throw new Error(`Could not load the course holes: ${error.message}`);
  }
  return parseCourseHoles(data);
}
