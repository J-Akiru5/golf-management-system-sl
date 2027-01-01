import { createContext, type ReactNode, useContext } from "react";

export interface OnboardingControls {
  /** Reopens the onboarding guide above the tabs; completion stays stored as already done. */
  showOnboarding: () => void;
}

const OnboardingContext = createContext<OnboardingControls | null>(null);

export function OnboardingProvider({
  controls,
  children,
}: {
  controls: OnboardingControls;
  children: ReactNode;
}) {
  return <OnboardingContext.Provider value={controls}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingControls {
  const controls = useContext(OnboardingContext);
  if (!controls) {
    throw new Error("useOnboarding must be used inside OnboardingProvider");
  }
  return controls;
}
