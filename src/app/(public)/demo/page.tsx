import type { Metadata } from "next";
import Link from "next/link";
import { PublicBottomBar } from "@/components/MobileTabBar";
import { DemoRequestForm } from "@/components/public/DemoRequestForm";
import { TeeLineLogo } from "@/components/TeeLineLogo";
import { openGraphFor, SITE_NAME, twitterFor } from "@/lib/seo";
import "@/components/landing/landing.css";

export const metadata: Metadata = {
  title: "Request a demo",
  description:
    "Ask for a walkthrough of TeeLine Golf with your club's own event: entries, the draw, published pairings and live scoring.",
  alternates: { canonical: "/demo" },
  openGraph: openGraphFor({
    title: `Request a demo | ${SITE_NAME}`,
    description:
      "Ask for a walkthrough of TeeLine Golf with your club's own event: entries, the draw, published pairings and live scoring.",
    path: "/demo",
  }),
  twitter: twitterFor({
    title: `Request a demo | ${SITE_NAME}`,
    description:
      "Ask for a walkthrough of TeeLine Golf with your club's own event: entries, the draw, pairings and live scoring.",
  }),
};

/**
 * The demo request page.
 *
 * One form, and nothing is read back here. The note goes to the club's private feedback inbox with
 * the category `demo`; the database resolves the club and stores the contact details only when the
 * visitor ticked the consent box.
 */
export default function DemoPage() {
  return (
    <main className="tl-demo-page mobile-bar-space">
      <div className="tl-demo-shell">
        <header className="tl-demo-intro">
          <Link className="tl-demo-back" href="/">
            Back to TeeLine Golf
          </Link>
          <Link className="tl-demo-logo" href="/" aria-label="TeeLine Golf home">
            <TeeLineLogo variant="reverse" width={172} />
          </Link>
          <p className="tl-kicker">Request a demo</p>
          <h1>See the desk with your club's own event.</h1>
          <p className="tl-demo-summary">
            We will walk through the parts your tournament committee handles:
          </p>
          <ul>
            <li>Collecting entries and preparing the field</li>
            <li>Reviewing the draw before publishing pairings</li>
            <li>Entering scores and following the public results</li>
            <li>Printing start sheets and scorecards</li>
          </ul>
        </header>
        <div className="tl-demo-form-wrap">
          <DemoRequestForm />
        </div>
      </div>

      <PublicBottomBar />
    </main>
  );
}
