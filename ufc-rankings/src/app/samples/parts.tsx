import Image from 'next/image';
import type { Row, SampleData } from './data';

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
export const year = (d: string) => d.slice(0, 4);
export const method = (m: string, r: number) =>
  m === 'KO/TKO' ? `KO, round ${r}` : m === 'SUB' ? `Submission, round ${r}` : m === 'U-DEC' ? 'Unanimous decision' : m === 'M-DEC' ? 'Majority decision' : m === 'S-DEC' ? 'Split decision' : m;

export function Cutout({ row, className, px = 460, priority }: { row: Row; className?: string; px?: number; priority?: boolean }) {
  if (!row.body) return null;
  return <Image src={row.body} alt={row.name} width={460} height={700} sizes={`${px}px`} className={className} priority={priority} />;
}
export function Head({ row, className }: { row: Row; className?: string }) {
  return (
    <span className={className}>
      {row.head && <Image src={row.head} alt="" width={256} height={160} sizes="128px" />}
    </span>
  );
}

// In-cage trajectory as a step line: it only moves on results, so a win can
// never draw as a decline (same rule as the live Gauntlet).
export function Steps({ pts, labels }: { pts: SampleData['fighter']['points']; labels: string[] }) {
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const ys = pts.map((p) => p.y);
  const lo = Math.min(...ys) - 12, hi = Math.max(...ys) + 14;
  const X = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  const Y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const d = pts.map((p, i) => (i ? `H${X(p.t)}V${Y(p.y)}` : `M0 ${Y(p.y)}`)).join('');
  const years = Array.from({ length: new Date(t1).getUTCFullYear() - new Date(t0).getUTCFullYear() }, (_, i) => new Date(t0).getUTCFullYear() + 1 + i);
  const ticks = [1500, 1525, 1550, 1575, 1600, 1625].filter((v) => v > lo && v < hi);
  return (
    <div className="steps" role="img" aria-label={`Rating after each fight, from ${pts[0].y} to ${pts[pts.length - 1].y}`}>
      <div className="steps-plot">
        {ticks.map((v) => <i key={v} className="steps-grid" style={{ top: `${Y(v)}%` }}><b>{v}</b></i>)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d={d} vectorEffect="non-scaling-stroke" />
        </svg>
        {pts.map((p) => {
          const lab = labels.includes(p.opp);
          return (
            <span key={p.date} className={`steps-dot r-${p.res}`} style={{ left: `${X(p.t)}%`, top: `${Y(p.y)}%` }} title={`${p.date} ${p.res} ${p.opp} ${signed(Math.round(p.d))}`}>
              {lab && <em className={`${p.res === 'L' ? 'below' : 'above'} ${X(p.t) > 88 ? 'end' : X(p.t) < 8 ? 'start' : ''}`}>{p.opp.split(' ').pop()} {signed(Math.round(p.d))}</em>}
            </span>
          );
        })}
      </div>
      <div className="steps-x">
        {years.map((y) => <span key={y} style={{ left: `${X(Date.UTC(y, 0, 1))}%` }}>{y}</span>)}
      </div>
    </div>
  );
}

export const NAV = ['Rankings', 'Fight cards', 'Prospects', 'Pound for pound', 'Leaders', 'Compare', 'Odds'];
export const DIVS: [string, string][] = [
  ['HW', 'Heavyweight'], ['LHW', 'Light Heavyweight'], ['MW', 'Middleweight'], ['WW', 'Welterweight'], ['LW', 'Lightweight'],
  ['FW', 'Featherweight'], ['BW', 'Bantamweight'], ['FLW', 'Flyweight'], ['W BW', "Women's Bantamweight"], ['W FLW', "Women's Flyweight"], ['W SW', "Women's Strawweight"],
];

// Our order (left) joined to the UFC's (right). Everyone outside our top 20 sits on one overflow row.
export function Slope({ data }: { data: SampleData }) {
  const N = 20, H = 26;
  const y = (n: number) => (Math.min(n, N + 1) - 0.5) * H;
  const inUfc = data.contenders.filter((r) => r.ufc !== null);
  return (
    <div className="slope" style={{ height: (N + 1) * H }}>
      <svg viewBox={`0 0 100 ${(N + 1) * H}`} preserveAspectRatio="none" aria-hidden>
        {inUfc.map((r) => <path key={r.id} className={Math.abs(r.gap!) < 3 ? 'flat' : r.gap! > 0 ? 'hi' : 'lo'} d={`M0 ${y(r.rank!)}L100 ${y(r.ufc!)}`} vectorEffect="non-scaling-stroke" />)}
      </svg>
      {data.contenders.slice(0, N).map((r) => <span key={r.id} className={`L ${r.ufc === null ? 'only' : ''}`} style={{ top: y(r.rank!) }}>{r.last} <b>{r.rank}</b></span>)}
      {inUfc.filter((r) => r.rank! > N).map((r) => <span key={r.id} className="L" style={{ top: y(N + 1) }}>{r.last} <b>{r.rank}</b></span>)}
      {inUfc.map((r) => <span key={r.id} className="R" style={{ top: y(r.ufc!) }}><b>{r.ufc}</b> {r.last}</span>)}
      {data.missing.map((m) => <span key={m.name} className="R only" style={{ top: y(m.ufc) }}><b>{m.ufc}</b> {m.name.split(' ').pop()}</span>)}
    </div>
  );
}
