'use client';

import { useState, useEffect } from 'react';
import DivisionStage from '@/components/broadcast/DivisionStage';
import DivisionStrip from '@/components/broadcast/DivisionStrip';
import RankRows from '@/components/broadcast/RankRows';
import RankingControls from '@/components/broadcast/RankingControls';
import SlopeChart from '@/components/broadcast/SlopeChart';
import SplitStrip from '@/components/broadcast/SplitStrip';
import { monthYear } from '@/components/broadcast/marks';
import type { DivisionRankings } from '@/lib/types';
import { isReigningChampion } from '@/lib/fighterDisplay';
import { DEFAULT_FILTERS, isDefaultFilters, type FilterParams } from '@/lib/filters';

function buildQuery(division: string, f: FilterParams): string {
  const p = new URLSearchParams({ division });
  if (f.eraStartYear != null) p.set('era', String(f.eraStartYear));
  if (f.finishWeight !== 0.5) p.set('finish', String(f.finishWeight));
  if (f.recencyWeight !== 0.5) p.set('recency', String(f.recencyWeight));
  if (f.activityWeight !== 0.5) p.set('activity', String(f.activityWeight));
  if (f.pureElo) p.set('pure', '1');
  return p.toString();
}

// Client island of the (server-rendered) division page. The route's division
// arrives pre-ranked as initialRankings (house algorithm, ISR-cached), so the
// default view paints with zero client fetches; only changing the division
// in-place or moving a filter slider hits /api/rankings.
export default function DivisionClient({
  division,
  initialRankings,
}: {
  division: string;
  initialRankings: DivisionRankings;
}) {
  const [selectedDivision, setSelectedDivision] = useState<string>(division);
  const [filters, setFilters] = useState<FilterParams>(DEFAULT_FILTERS);
  // Holds ONLY the result of a non-neutral fetch (a different division or moved
  // filters). The neutral view is derived straight from initialRankings, so this
  // stays null until the user actually asks for something the server didn't render.
  const [fetched, setFetched] = useState<DivisionRankings | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep local selection in sync if the user navigates to a different
  // /division/[division] URL (e.g. via browser back/forward). Render-time
  // adjustment (not an effect) so the stale division never paints.
  const [prevRouteDivision, setPrevRouteDivision] = useState(division);
  if (prevRouteDivision !== division) {
    setPrevRouteDivision(division);
    setSelectedDivision(division);
  }

  // The neutral view (route's own division, house filters) is exactly what the
  // server already rendered — render derives it from initialRankings directly
  // (see displayRankings below), so the effect neither fetches nor writes state.
  const neutral = selectedDivision === division && isDefaultFilters(filters);

  useEffect(() => {
    if (neutral) return; // nothing to fetch; render falls back to initialRankings
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/rankings?${buildQuery(selectedDivision, filters)}`);
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        const data: DivisionRankings = await res.json();
        if (!cancelled) setFetched(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unknown error');
          setFetched(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neutral, selectedDivision, filters.eraStartYear, filters.finishWeight, filters.recencyWeight, filters.activityWeight, filters.pureElo]);

  // Claim the click (switch in place) only when a plain link would lose something:
  // custom weights, or a view that already left this URL's division.
  const pickDivision = (d: string): boolean => {
    if (isDefaultFilters(filters) && d !== division) return false;
    setSelectedDivision(d);
    return true;
  };

  // What the table shows: the server-rendered data for the neutral view, else
  // the fetched result (falling back to initialRankings during the debounce so
  // stale-but-present rows show instead of an empty flash). loading/error only
  // apply while a fetch is the source of truth — never over the neutral view.
  const displayRankings = neutral ? initialRankings : (fetched ?? initialRankings);

  const champion = displayRankings.fighters.find(isReigningChampion);
  const contenders = displayRankings.fighters.filter((f) => f !== champion);
  const missing = displayRankings.notInOurList ?? [];
  const busy = !neutral && (loading || fetched == null) && !error;

  return (
    <div className="fr">
      <DivisionStrip active={selectedDivision} onPick={pickDivision} />
      <div className="fr-page" aria-busy={busy}>
        <DivisionStage division={displayRankings.division} champion={champion} contenders={contenders} />
        <SplitStrip division={displayRankings.division} contenders={contenders} />

        <div className="fr-main">
          <section className="fr-list">
            <div className="hdr">
              <h1>{displayRankings.division}</h1>
              <RankingControls filters={filters} onChange={setFilters} />
            </div>
            {!neutral && error && (
              <p className="fr-error" role="alert">That ranking failed to load ({error}). Showing the house {displayRankings.division} ranking instead.</p>
            )}
            {displayRankings.fighters.length > 0 ? (
              <RankRows division={displayRankings.division} champion={champion} contenders={contenders} />
            ) : (
              <p className="fr-note">No fighters qualify in this division with these settings.</p>
            )}
            <p className="fr-note">
              Ranked on fight results only: no media votes, no popularity. The UFC ranks 15 per division and we rank{' '}
              {displayRankings.fighters.length}.
              {missing.length > 0 && <> Not on our list: {missing.map((m) => `${m.name} (UFC ${m.ufcRank}${m.listedIn ? `, we rank them at ${m.listedIn}` : ''})`).join(', ')}.</>}{' '}
              Updated {monthYear(displayRankings.generatedAt)}.
            </p>
          </section>

          <aside>
            <h2>Our order against theirs</h2>
            <p>Green: we rate them three or more places higher. Orange: three or more lower.</p>
            <SlopeChart contenders={contenders} notInOurList={missing} />
          </aside>
        </div>
      </div>
    </div>
  );
}
