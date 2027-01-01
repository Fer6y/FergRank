import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFighterProfile, type FighterProfile } from '@/lib/fighterProfile';
import { buildWhyThisRank } from '@/lib/fighterDisplay';
import ProfileRadar from '@/components/ProfileRadar';
import CareerSchedule from '@/components/CareerSchedule';
import FighterHero from '@/components/broadcast/FighterHero';
import WhyStrip from '@/components/broadcast/WhyStrip';
import AdvancedAnalyticsSection, { GrapplePanel } from '@/components/AdvancedAnalytics';
import FightHistory from '@/components/FightHistory';
import AnalystPageContext from '@/components/AnalystPageContext';

export const revalidate = 86400;

export default async function FighterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ d?: string }>;
}) {
  const { id } = await params;
  const { d } = await searchParams;
  const p = await getFighterProfile(id, d);
  if (!p) notFound();

  // Where "back" goes: to the division the user came from (the `d` hint, or the
  // fighter's own division) rather than the all-divisions homepage. Keeps
  // navigation linear — you return to the list you left.
  const backDivision = d || p.division;
  const why = p.ranked ? buildWhyThisRank(p.ranked, p.history) : null;

  return (
    <div className="fr">
      {/* Point the analyst dock at this fighter while the profile is open. */}
      <AnalystPageContext fighterId={p.fighterId} fighterName={p.fullName} />

      <nav className="fr-crumbs" aria-label="Fighter">
        <Link href={backDivision ? `/division/${encodeURIComponent(backDivision)}` : '/'}>
          ← {backDivision ? `${backDivision} rankings` : 'All rankings'}
        </Link>
        <Link href={`/compare?a=${encodeURIComponent(p.fighterId)}`}>Compare</Link>
      </nav>

      <div className="fr-page">
        <FighterHero p={p} />
        {why && <WhyStrip why={why} rank={p.isChampion ? null : p.displayRank} />}

        {/* The reasoning sits directly under the rank it explains (DESIGN_VISION §5). */}
        <div className="fr-two">
          <section>
            {why ? (
              <>
                <p className="fr-lede">{why.headline}</p>
                <ul className="fr-points">
                  {why.insights.map((ins, i) => (
                    <li key={i} className={ins.kind}>{ins.text}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="fr-lede">
                Not ranked right now. A ranking needs three or more UFC fights and a recent run in one weight class. Current
                rating {Math.round(p.eloRating)}, peak {Math.round(p.eloPeak)}.
              </p>
            )}
          </section>
          <div>
            {p.nextFight && <NextFight next={p.nextFight} />}
            <Facts p={p} />
          </div>
        </div>

        {p.advanced ? (
          <AdvancedAnalyticsSection
            advanced={p.advanced}
            trendRead={p.trendRead}
            benchmark={p.divisionBenchmark}
            scheduleContext={p.scheduleContext}
            gauntlet={p.gauntlet}
            history={p.history}
            radar={p.radar}
            grapple={p.grapple}
          />
        ) : (
          // No charted stats (no per-fight numbers to chart): the log and the shape.
          <div className="fr-two">
            <section className="fr-log">
              <h2>Fight log</h2>
              <FightHistory history={p.history} strikes={{}} />
            </section>
            <div className="space-y-8">
              <section>
                <h2>Attributes</h2>
                <div className="max-w-[300px]"><ProfileRadar radar={p.radar} /></div>
              </section>
              {p.grapple && <GrapplePanel grapple={p.grapple} />}
            </div>
          </div>
        )}

        {/* Career-wide and display-only (careerSos.ts): needs only the Elo trace, so
            it shows for any fighter with 3+ traced fights. */}
        {p.careerSos && (
          <div className="fr-wide"><CareerSchedule sos={p.careerSos} hasWindowedSos={p.sos != null} /></div>
        )}

        <p className="fr-end fr-note">
          Coming later: a community confidence vote and comments, shown beside the rank and never replacing it.
        </p>
      </div>
    </div>
  );
}

// Next scheduled bout. Display only; never affects the rank.
function NextFight({ next }: { next: NonNullable<FighterProfile['nextFight']> }) {
  return (
    <section className="fr-next" aria-label="Next fight">
      <b>Next</b>
      <div>
        <strong>
          vs{' '}
          {next.opponentId ? <Link href={`/fighter/${next.opponentId}`}>{next.opponentName}</Link> : next.opponentName}
        </strong>
        {[next.isMainEvent && 'Main event', next.weightClass, next.eventName, next.eventDate && formatEventDate(next.eventDate)]
          .filter(Boolean)
          .join(', ')}
      </div>
    </section>
  );
}

function Facts({ p }: { p: FighterProfile }) {
  const rows: [string, string][] = [
    ['Current Elo', p.eloRating.toFixed(0)],
    ['Peak Elo', p.eloPeak.toFixed(0)],
  ];
  if (p.sos != null) rows.push(['Schedule, out of 100', p.sos.toFixed(0)]);
  if (p.ranked) rows.push(['Schedule, adjusted for activity', p.ranked.scheduleStrength.toFixed(0)]);
  rows.push(['UFC fights', `${p.fightCount}`]);
  if (p.history.length > 0) rows.push(['Months since last fight', p.monthsSinceLastFight.toFixed(0)]);
  return (
    <section>
      <h2 className="mb-3">At a glance</h2>
      <dl className="fr-facts">
        {rows.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}

function formatEventDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
