import Link from "next/link";

export interface GolferPlaceholderLink {
  href: string;
  label: string;
  primary?: boolean;
}

/**
 * An honest placeholder for a golfer screen whose real content lands in a later task. It says what
 * is not built yet and links only to screens that already work; it never shows sample scores,
 * tee times or standings.
 */
export function GolferPlaceholder({
  eyebrow,
  title,
  body,
  links = [],
}: {
  eyebrow: string;
  title: string;
  body: string;
  links?: readonly GolferPlaceholderLink[];
}) {
  return (
    <div className="player-page grid gap-4">
      <header className="grid gap-1">
        <p className="overline">{eyebrow}</p>
        <h1 className="font-serif text-[28px] leading-8 font-semibold">{title}</h1>
      </header>

      <section className="card grid gap-3" role="status">
        <p className="m-0">{body}</p>
        {links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`btn no-underline ${link.primary ? "gold" : "ghost"}`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
