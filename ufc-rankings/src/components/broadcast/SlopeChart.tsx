import type { RankedFighter } from '@/lib/types';
import { officialNumber, rankGap, surname } from '@/lib/fighterDisplay';

const TOP = 20;   // our first 20 sit at their true height
const ROW = 26;

// Our order (left) joined to the UFC's (right). Anyone the UFC ranks who falls
// outside our top 20 gets their own line under a break, in our order, so two
// fighters can never print on top of each other.
export default function SlopeChart({
  contenders,
  notInOurList,
}: {
  contenders: RankedFighter[];
  notInOurList: { ufcRank: number; name: string }[];
}) {
  const ours = contenders.map((f, i) => ({
    id: f.fighterId,
    name: surname(f.fullName),
    rank: i + 1,
    ufc: officialNumber(f.officialRank),
    gap: rankGap(f.officialRank, i + 1),
  }));
  const top = ours.slice(0, TOP);
  const beyond = ours.slice(TOP).filter((r) => r.ufc != null);
  const rows = top.length + (beyond.length ? beyond.length + 0.5 : 0);
  const height = Math.max(rows, 15) * ROW;
  const at = (slot: number) => (slot + 0.5) * ROW;
  const left = [
    ...top.map((r, i) => ({ ...r, y: at(i) })),
    ...beyond.map((r, i) => ({ ...r, y: at(top.length + 0.5 + i) })),
  ];

  return (
    <div>
      <div className="fr-slope-h">
        <span>FergRank</span>
        <span>UFC</span>
      </div>
      <div className="fr-slope" style={{ height }}>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
          {left.map((r) =>
            r.ufc != null && r.gap != null ? (
              <path
                key={r.id}
                className={Math.abs(r.gap) < 3 ? undefined : r.gap > 0 ? 'hi' : 'lo'}
                d={`M0 ${r.y}L100 ${at(r.ufc - 1)}`}
                vectorEffect="non-scaling-stroke"
              />
            ) : null
          )}
        </svg>
        {beyond.length > 0 && <i className="break" style={{ top: (top.length + 0.25) * ROW }} />}
        {left.map((r) => (
          <span key={r.id} className={`L${r.ufc == null ? ' only' : ''}`} style={{ top: r.y }}>
            <em>{r.name}</em> <b>{r.rank}</b>
          </span>
        ))}
        {ours.map((r) =>
          r.ufc != null ? (
            <span key={r.id} className="R" style={{ top: at(r.ufc - 1) }}>
              <b>{r.ufc}</b> <em>{r.name}</em>
            </span>
          ) : null
        )}
        {notInOurList.map((m) => (
          <span key={m.name} className="R only" style={{ top: at(m.ufcRank - 1) }}>
            <b>{m.ufcRank}</b> <em>{surname(m.name)}</em>
          </span>
        ))}
      </div>
    </div>
  );
}
