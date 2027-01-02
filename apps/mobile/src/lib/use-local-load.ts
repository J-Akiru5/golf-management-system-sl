import { useCallback, useEffect, useState } from "react";
import type { LocalHostError, LocalResult } from "./local-host";

export type LocalLoadState<T> =
  | { status: "loading" }
  | { status: "loaded"; value: T }
  | { status: "failed"; error: LocalHostError };

/**
 * Runs one local-host loader on mount, when its identity changes and on Retry/Refresh. Pass `null`
 * to skip (signed out). An unmount, new attempt or changed loader aborts the previous request.
 */
export function useLocalLoad<T>(load: ((signal: AbortSignal) => Promise<LocalResult<T>>) | null): {
  state: LocalLoadState<T>;
  reload: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LocalLoadState<T>>({ status: "loading" });

  useEffect(() => {
    if (!load) {
      setState({ status: "loading" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });
    load(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setState(
          result.ok
            ? { status: "loaded", value: result.value }
            : { status: "failed", error: result.error },
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "failed",
          error: {
            kind: "unreachable",
            message: error instanceof Error ? error.message : "Unexpected local host error",
          },
        });
      });
    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { state, reload };
}
