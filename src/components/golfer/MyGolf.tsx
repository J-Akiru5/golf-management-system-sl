import {
  Award,
  BadgeCheck,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileText,
  History,
  type LucideIcon,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/bits";
import { displayName } from "@/lib/format";
import type { Translate } from "@/lib/i18n/t";
import { MY_GOLF_MENU, type MyGolfMenuId, type MyGolfStats } from "@/lib/player/my-golf";
import type { OwnProfile } from "@/lib/player/profile";

const ICONS: Record<MyGolfMenuId, LucideIcon> = {
  history: History,
  scorecards: FileText,
  stats: BarChart3,
  achievements: Award,
  partners: Users,
  upcoming: CalendarDays,
};

function StatTile({ term, value, note }: { term: string; value: string; note: string | null }) {
  return (
    <div className="mg-stat">
      <dt>{term}</dt>
      <dd className={note ? "is-empty" : undefined}>{value}</dd>
      {note && <dd className="mg-stat-note">{note}</dd>}
    </div>
  );
}

/**
 * The signed-in golfer's My Golf screen.
 *
 * The hero shows the player's own name, optional public photo (initials otherwise) and the
 * Verified badge only when the profile row says verified. Every figure in the stat strip comes
 * from published scorecards in the portal; missing figures stay as honest empty states. Menu
 * entries link only to screens that already exist; the rest say "Coming soon" and explain why.
 */
export function MyGolf({
  t,
  profile,
  stats,
  photoUrl,
  demo = false,
}: {
  t: Translate;
  profile: OwnProfile;
  stats: MyGolfStats;
  /** Public photo URL only when the record and public consent allow it. */
  photoUrl?: string;
  demo?: boolean;
}) {
  const rawName = profile.player.name.trim();
  const name = rawName ? displayName(rawName) : t("golfer.profile.nameFallback");

  return (
    <div className="player-page mg" data-testid="my-golf">
      {demo && (
        <p className="notice" role="status">
          {t("golfer.profile.demoNotice")}
        </p>
      )}

      <section className="mg-hero" aria-labelledby="my-golf-name" data-testid="my-golf-hero">
        <div className="mg-hero-top">
          <span className="mg-avatar">
            <Avatar name={name} photo={photoUrl} large />
          </span>
          <div className="mg-hero-copy">
            <p className="overline !text-gold-on-forest">{t("golfer.profile.eyebrow")}</p>
            <h1 id="my-golf-name" className="mg-name">
              {name}
            </h1>
            {profile.verified && (
              <span className="mg-verified" data-testid="my-golf-verified">
                <BadgeCheck aria-hidden="true" />
                {t("golfer.profile.verified")}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="mg-stats" aria-labelledby="my-golf-stats-h" data-testid="my-golf-stats">
        <h2 id="my-golf-stats-h" className="mg-section-title">
          {t("golfer.profile.statsLabel")}
        </h2>
        <dl className="mg-stat-grid">
          <StatTile
            term={t("golfer.profile.statTournaments")}
            value={String(stats.tournamentsPlayed)}
            note={stats.tournamentsPlayed === 0 ? t("golfer.profile.statTournamentsEmpty") : null}
          />
          <StatTile
            term={t("golfer.profile.statBestGross")}
            value={stats.bestGross === null ? "—" : String(stats.bestGross)}
            note={stats.bestGross === null ? t("golfer.profile.statBestGrossEmpty") : null}
          />
          <StatTile
            term={t("golfer.profile.statPodiums")}
            value="—"
            note={t("golfer.profile.statPodiumsEmpty")}
          />
        </dl>
        <p className="mg-stats-source">{t("golfer.profile.statSource")}</p>
      </section>

      <section className="mg-menu" aria-labelledby="my-golf-menu-h">
        <h2 id="my-golf-menu-h" className="mg-section-title">
          {t("golfer.profile.menuTitle")}
        </h2>
        <ul className="mg-menu-list" aria-label={t("golfer.profile.menuLabel")}>
          {MY_GOLF_MENU.map((item) => {
            const Icon = ICONS[item.id];
            const label = t(item.labelKey);
            const description = t(item.descriptionKey);
            const icon = (
              <span className="mg-menu-icon">
                <Icon aria-hidden="true" />
              </span>
            );

            if (item.href) {
              return (
                <li key={item.id}>
                  <Link href={item.href} className="mg-menu-row" data-testid={`my-golf-${item.id}`}>
                    {icon}
                    <span className="mg-menu-text">
                      <span className="mg-menu-label">{label}</span>
                      <span className="mg-menu-desc">{description}</span>
                    </span>
                    <ChevronRight className="mg-menu-chevron" aria-hidden="true" />
                  </Link>
                </li>
              );
            }

            return (
              <li key={item.id}>
                <details className="mg-menu-soon" data-testid={`my-golf-${item.id}`}>
                  <summary className="mg-menu-row">
                    {icon}
                    <span className="mg-menu-text">
                      <span className="mg-menu-label">{label}</span>
                    </span>
                    <span className="mg-soon-chip">{t("golfer.profile.comingSoon")}</span>
                    <ChevronDown className="mg-menu-chevron" aria-hidden="true" />
                  </summary>
                  <p className="mg-menu-soon-body">{description}</p>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <Link href="/my/profile/settings" className="mg-settings" data-testid="my-golf-settings">
        <span className="mg-menu-icon">
          <Settings aria-hidden="true" />
        </span>
        <span className="mg-menu-text">
          <span className="mg-menu-label">{t("golfer.profile.settingsTitle")}</span>
          <span className="mg-menu-desc">{t("golfer.profile.settingsBody")}</span>
        </span>
        <ChevronRight className="mg-menu-chevron" aria-hidden="true" />
      </Link>
    </div>
  );
}
