import { useCallback, useEffect, useState } from "react";

export type AsyncLoadState<T> =
  | { status: "loading" }
  | { status: "loaded"; outcome: T }
  | { status: "failed"; message: string };

/**
 * Runs one public loader on mount and on Retry. The loader reference must be stable (a
 * module-level function), so the effect only reruns when Retry is pressed. An unmount or a new
 * attempt aborts the previous request.
 */
export function usePublicLoad<T>(load: (signal: AbortSignal) => Promise<T>): {
  state: AsyncLoadState<T>;
  reload: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AsyncLoadState<T>>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    load(controller.signal)
      .then((outcome) => {
        if (!controller.signal.aborted) setState({ status: "loaded", outcome });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            status: "failed",
            message: error instanceof Error ? error.message : "Unexpected error",
          });
        }
      });
    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { state, reload };
}
