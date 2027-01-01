import type { ReactNode } from "react";
import { GolferNav } from "@/components/golfer/GolferNav";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import "@/components/public/public.css";

/**
 * The shared public frame. Guests get the same five golfer tabs as signed-in players (with Sign in
 * in place of My Golf): the fixed phone bar and the wide-screen row come from the golfer shell.
 */
export function PublicShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="tl-public-layout has-golfer-nav">
      <PublicHeader />
      <GolferNav audience="guest" />
      <div className={`tl-pub${wide ? " is-wide" : ""}`}>{children}</div>
      <PublicFooter />
    </div>
  );
}
