import type { WhyThisRank } from '@/lib/fighterDisplay';
import { ordinalWord, signed } from '@/lib/fighterDisplay';

const PLAIN: Record<string, { label: string; title: string }> = {
  'Base Elo': { label: 'Base rating', title: 'Elo from UFC results: who they beat, how, and how recently' },
  Metrics: { label: 'Fight metrics', title: 'Striking and grappling in recent fights' },
  SoS: { label: 'Schedule', title: 'How strong recent opponents were' },
  Official: { label: 'UFC seed', title: 'A small nudge from the UFC ranking' },
  Pedigree: { label: 'Before the UFC', title: 'Record in other promotions; fades out with UFC fights' },
  Untested: { label: 'Untested hold', title: 'Released by the first win over a ranked-calibre opponent' },
};

// The rating as a sum, left to right, ending in the number that sets the rank.
export default function WhyStrip({ why, rank }: { why: WhyThisRank; rank: number | null }) {
  const [base, ...adjustments] = why.parts;
  return (
    <section className="fr-why">
      <h2>{rank == null ? 'The champion’s rating' : `Why ${ordinalWord(rank)}`}</h2>
      <div title={PLAIN[base.label]?.title}>
        <b>{Math.round(base.value)}</b>
        {PLAIN[base.label]?.label ?? base.label}
      </div>
      {adjustments.filter((p) => p.value !== 0).map((p) => (
        <div key={p.label} title={PLAIN[p.label]?.title}>
          <b>{signed(p.value, 1)}</b>
          {PLAIN[p.label]?.label ?? p.label}
        </div>
      ))}
      <div className="tot">
        <b>{Math.round(why.final)}</b>
        Final rating
      </div>
    </section>
  );
}
