import type { AdvancedStats, TrendInsight, RatioBenchmark, ScheduleContext, Gauntlet as GauntletData } from '@/lib/advancedStats';
import type { FightTrace } from '@/lib/eloEngine';
import type { GrappleGradient } from '@/lib/grappleGradient';
import Gauntlet from './Gauntlet';
import ScheduleContextStrip from './ScheduleContextStrip';
import FightHistory, { type StrikeRate } from './FightHistory';
import GrappleRamp from './GrappleRamp';
import ProfileRadar from './ProfileRadar';
import PaceTables from './PaceTables';

interface RadarAxes {
  strike: number;
  grappling: number;
  finishing: number;
  activity: number;
  oppQuality: number;
}

// The profile's analytics: rating chart beside the fight log, then the fighter
// against the division, schedule and pace, and the supporting panels. A red dot
// marks the signals that feed the bounded ±30 metrics bonus; nothing here touches
// the Elo core. Renders inside the `.fr` scope (broadcast.css).
export default function AdvancedAnalyticsSection({
  advanced,
  trendRead,
  benchmark,
  scheduleContext,
  gauntlet,
  history,
  radar,
  grapple,
}: {
  advanced: AdvancedStats;
  trendRead: TrendInsight[];
  benchmark: RatioBenchmark | null;
  scheduleContext: ScheduleContext | null;
  gauntlet: GauntletData | null;
  history: FightTrace[];
  radar: RadarAxes;
  grapple: GrappleGradient | null;
}) {
  // Per-fight strike rates (landed/absorbed per 15) keyed by fightId → the
  // exchange bars in the fight log beside the rating chart.
  const strikes: Record<string, StrikeRate> = {};
  for (const pt of advanced.timeline) {
    strikes[pt.fightId] = { landed: pt.landedPer15, absorbed: pt.absorbedPer15 };
  }
  const finishes = advanced.finishWins.length > 0 || advanced.finishedBy.length > 0;

  return (
    <>
      <div className="fr-two">
        <div>
          {gauntlet ? (
            <Gauntlet gauntlet={gauntlet} />
          ) : (
            <>
              <h2>Rating, fight by fight</h2>
              <p className="fr-note">Not enough fights against rated opponents to draw a chart.</p>
            </>
          )}
          <DivisionBars advanced={advanced} benchmark={benchmark} />
          {trendRead.length > 0 && (
            <section className="fr-block">
              <h2>Recent trend</h2>
              <ul className="fr-points">
                {trendRead.map((ins, i) => (
                  <li key={i} className={ins.kind}>{ins.text}</li>
                ))}
              </ul>
              <p className="fr-note" style={{ paddingInline: 0 }}>
                Weighed against mileage, opposition and damage before anything is called a trend. It never touches the rank.
              </p>
            </section>
          )}
        </div>
        <section className="fr-log">
          <h2>Fight log</h2>
          <FightHistory history={history} strikes={strikes} />
        </section>
      </div>

      <section className="fr-wide">
        <h2>Pace and recent schedule</h2>
        {scheduleContext && <ScheduleContextStrip ctx={scheduleContext} />}
        <PaceTables advanced={advanced} benchmark={benchmark} />
      </section>

      <div className="fr-three">
        <section>
          <h2>Durability</h2>
          <DurabilityPanel advanced={advanced} />
        </section>
        <section>
          <h2>Finishes</h2>
          {finishes ? (
            <div className="grid grid-cols-2 gap-5">
              <FinishList title="Won by" entries={advanced.finishWins} />
              <FinishList title="Lost by" entries={advanced.finishedBy} />
            </div>
          ) : (
            <p className="fr-note" style={{ paddingInline: 0 }}>No finishes on record either way.</p>
          )}
        </section>
        <section>
          <h2>Attributes</h2>
          <p className="fr-note" style={{ margin: '-6px 0 8px', padding: 0 }}>Being reworked. Trust the bars and tables over this shape.</p>
          <div className="max-w-[300px]"><ProfileRadar radar={radar} /></div>
        </section>
        {grapple && <GrapplePanel grapple={grapple} />}
      </div>
    </>
  );
}

// Grappling on the grey→blue ramp, ranked against the fighter's own division.
export function GrapplePanel({ grapple }: { grapple: GrappleGradient }) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <h2>Grappling</h2>
        <span className="font-display text-2xl leading-none" style={{ color: grapple.color }}>
          p{grapple.percentile}
        </span>
      </div>
      <GrappleRamp markers={[{ percentile: grapple.percentile, color: grapple.color }]} showScaleLabels />
      <p className="fr-note" style={{ paddingInline: 0 }}>
        Percentile for takedowns, control and ground share among fighters in this division with three or more fights.
        {grapple.breakdown && <> {grapple.breakdown.summary}</>}
      </p>
    </section>
  );
}

// The five numbers that describe how a fighter fights, each against the median of
// the division's ranked pool. Every bar has its own scale.
function DivisionBars({ advanced, benchmark }: { advanced: AdvancedStats; benchmark: RatioBenchmark | null }) {
  const c = advanced.career;
  const med = benchmark?.pace;
  const ratio = advanced.ratioCareer;
  const recent = advanced.ratioRecent;
  const rows: { label: string; value: number | null; median: number | null | undefined; unit?: string; digits?: number }[] = [
    { label: 'Strikes landed per 15 min', value: c.landedPer15, median: benchmark?.landedPer15 },
    { label: 'Strikes absorbed per 15 min', value: c.absorbedPer15, median: benchmark?.absorbedPer15 },
    { label: 'Landed for each one absorbed', value: ratio, median: benchmark?.ratio, digits: 2 },
    { label: 'Takedowns per 15 min', value: c.tdPer15, median: med?.tdPer15 },
    { label: 'Time in control', value: c.ctrlSharePct, median: med?.ctrlSharePct, unit: '%' },
  ];
  return (
    <section className="fr-block">
      <h2>{benchmark ? 'Against the division' : 'Career rates'}</h2>
      <div className="fr-bars">
        {rows.map(({ label, value, median, unit = '', digits = 1 }) => {
          if (value == null) return null;
          const top = Math.max(value, median ?? 0, 0.01) * 1.08;
          return (
            <div key={label}>
              <span>{label}</span>
              <i>
                <u style={{ width: `${(value / top) * 100}%` }} />
                {median != null && <s style={{ left: `${(median / top) * 100}%` }} />}
              </i>
              <b>{value.toFixed(digits)}{unit}</b>
              <small>{median != null && `${median.toFixed(digits)}${unit} median`}</small>
            </div>
          );
        })}
      </div>
      <p className="fr-note" style={{ paddingInline: 0 }}>
        White: career, from the {c.fights} {c.fights === 1 ? 'fight' : 'fights'} with full stats.{' '}
        {benchmark ? <>Red mark: median of {benchmark.sample} ranked fighters.</> : 'No median to compare with in this weight class.'}
        {recent != null && advanced.recent && <> Over the last {advanced.recent.fights} of those they landed {recent.toFixed(2)} for each one absorbed.</>}
      </p>
    </section>
  );
}

function DurabilityPanel({ advanced }: { advanced: AdvancedStats }) {
  const d = advanced.durability;
  return (
    <dl className="fr-facts">
      <div>
        <dt>Times finished</dt>
        <dd>{d.timesFinished === 0 ? 'Never' : `${d.timesFinished}${d.lastFinishedYear ? ` (last ${d.lastFinishedYear})` : ''}`}</dd>
      </div>
      <div><dt>Losses by KO/TKO</dt><dd>{d.koTkoLosses}</dd></div>
      <div><dt>Losses by submission</dt><dd>{d.subLosses}</dd></div>
      <div><dt>Losses by decision</dt><dd>{d.decisionLosses}</dd></div>
      <div><dt>Knockdowns absorbed per 15 min</dt><dd>{d.kdAbsorbedPer15.toFixed(2)}</dd></div>
    </dl>
  );
}

function FinishList({ title, entries }: { title: string; entries: { label: string; count: number }[] }) {
  return (
    <div>
      <h3 className="mb-2">{title}</h3>
      {entries.length === 0 ? (
        <p style={{ color: 'var(--text-muted)' }}>None</p>
      ) : (
        <dl className="fr-facts">
          {entries.map((e) => (
            <div key={e.label}><dt>{e.label}</dt><dd>{e.count}</dd></div>
          ))}
        </dl>
      )}
    </div>
  );
}
