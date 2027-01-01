import Link from 'next/link';
import type { FightTrace } from '@/lib/eloEngine';
import { methodLabel, signed } from '@/lib/fighterDisplay';

// Per-fight strike rates (per 15 min), keyed by fightId — joined onto the Elo
// history so each row carries both the rating swing and the striking margin.
export interface StrikeRate {
  landed: number;
  absorbed: number;
}

const FIRST = 12;

// The fight log: result, opponent and method, strikes landed over absorbed, and
// the rating change. Both bars share one scale (the fighter's own busiest fight)
// so rows compare with each other. Bouts with no strike data say so.
export default function FightHistory({
  history,
  strikes,
}: {
  history: FightTrace[]; // newest-first
  strikes: Record<string, StrikeRate>; // fightId → landed/absorbed per 15
}) {
  if (history.length === 0) return <p className="fr-note">No dated fights on record.</p>;

  // Floor of 20 keeps low-output careers readable.
  const maxRate = Math.max(
    20,
    ...history.flatMap((f) => {
      const s = strikes[f.fightId];
      return s ? [s.landed, s.absorbed] : [];
    })
  );
  const rows = (fights: FightTrace[]) => (
    <ol>
      {fights.map((f, i) => (
        <FightRow key={`${f.fightId}-${i}`} f={f} s={strikes[f.fightId]} maxRate={maxRate} />
      ))}
    </ol>
  );
  const earlier = history.slice(FIRST);

  return (
    <>
      {rows(history.slice(0, FIRST))}
      {earlier.length > 0 && (
        <details>
          <summary>{earlier.length} earlier {earlier.length === 1 ? 'fight' : 'fights'}</summary>
          {rows(earlier)}
        </details>
      )}
      <p className="key">
        <span><i />Landed per 15 min</span>
        <span><i className="ab" />Absorbed per 15 min</span>
        <span>Right: rating change</span>
      </p>
    </>
  );
}

function FightRow({ f, s, maxRate }: { f: FightTrace; s?: StrikeRate; maxRate: number }) {
  const row = (
    <>
      <span className={`res r-${f.result}`}>{f.result}</span>
      <span className="opp">
        <b>{f.opponentName || 'Unknown opponent'}</b>
        <small>{methodLabel(f.method, f.round)}, {f.date.slice(0, 4)}</small>
      </span>
      {s ? (
        <span
          className="ex"
          role="img"
          aria-label={`${s.landed.toFixed(0)} strikes landed and ${s.absorbed.toFixed(0)} absorbed per 15 minutes`}
          title={`${s.landed.toFixed(0)} landed, ${s.absorbed.toFixed(0)} absorbed per 15 minutes`}
        >
          <u style={{ width: `${(s.landed / maxRate) * 100}%` }} />
          <u style={{ width: `${(s.absorbed / maxRate) * 100}%` }} />
        </span>
      ) : (
        <span className="ex"><small>No data</small></span>
      )}
      <span className="d">{signed(f.delta)}</span>
    </>
  );
  // Opponents we only know from Sherdog have no profile to link to.
  const linkable = !!f.opponentId && !/^(sd|us):/.test(f.opponentId);
  return (
    <li>
      {linkable ? <Link className="it" href={`/fighter/${f.opponentId}`}>{row}</Link> : <div className="it">{row}</div>}
    </li>
  );
}
