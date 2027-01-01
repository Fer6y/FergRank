import Link from 'next/link';
import type { RankedFighter } from '@/lib/types';
import { officialNumber, rankGap } from '@/lib/fighterDisplay';
import { fighterHref } from './DivisionStage';
import { Headshot } from './Photo';
import { GapChip } from './marks';

// The product's one claim, stated first: the four biggest disagreements with the
// UFC's list in this division.
export default function SplitStrip({ division, contenders }: { division: string; contenders: RankedFighter[] }) {
  const splits = contenders
    .map((f, i) => ({ f, rank: i + 1, gap: rankGap(f.officialRank, i + 1) }))
    .filter((s): s is typeof s & { gap: number } => !!s.gap)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || a.rank - b.rank)
    .slice(0, 4);
  if (splits.length === 0) return null;

  return (
    <section className="fr-split">
      <h2>Where we split from the UFC</h2>
      {splits.map(({ f, rank, gap }) => (
        <Link key={f.fighterId} href={fighterHref(f.fighterId, division)}>
          <Headshot src={f.avatarUrl} name={f.fullName} />
          <span className="who">{f.fullName}</span>
          <span className="vs">
            <b>{rank}</b> us <b>{officialNumber(f.officialRank)}</b> UFC
          </span>
          <GapChip gap={gap} />
        </Link>
      ))}
    </section>
  );
}
