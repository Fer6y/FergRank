'use client';

import { useState } from 'react';
import { DEFAULT_FILTERS, isDefaultFilters, type FilterParams } from '@/lib/filters';

// Era lens. The default (null) is the house "current form" view, where recency
// comes from the engine's continuous inactivity regression; a year is a hard
// window for the historical view.
const ERAS: { label: string; value: number | null }[] = [
  { label: 'Current form', value: null },
  { label: 'Since 2023', value: 2023 },
  { label: 'Since 2021', value: 2021 },
  { label: 'Since 2018', value: 2018 },
  { label: 'Since 2015', value: 2015 },
  { label: 'Since 2010', value: 2010 },
  { label: 'All-time', value: 1994 },
];

const WEIGHTS = [
  { key: 'finishWeight', label: 'Finishes' },
  { key: 'recencyWeight', label: 'Recent form' },
  { key: 'activityWeight', label: 'Activity' },
] as const;

// Three ways to see the list: the house ranking, raw Elo, or your own weights.
// The sliders stay folded away until asked for, so they never push the ranking
// off the first screen of a phone.
export default function RankingControls({
  filters,
  onChange,
}: {
  filters: FilterParams;
  onChange: (next: FilterParams) => void;
}) {
  const [open, setOpen] = useState(false);
  const house = isDefaultFilters(filters);
  const tuned = !isDefaultFilters({ ...filters, pureElo: false });

  return (
    <>
      <div className="fr-controls" role="group" aria-label="Ranking method">
        <button type="button" aria-pressed={house} onClick={() => onChange({ ...DEFAULT_FILTERS })}>
          House algorithm
        </button>
        <button
          type="button"
          aria-pressed={filters.pureElo}
          onClick={() => onChange({ ...filters, pureElo: !filters.pureElo })}
          title="Rank by raw Elo only, without the ranking adjustments"
        >
          Pure Elo
        </button>
        <button
          type="button"
          aria-pressed={tuned}
          aria-expanded={open}
          aria-controls="fr-tune"
          onClick={() => setOpen((o) => !o)}
        >
          Tune weights
        </button>
      </div>
      {open && (
        <div className="fr-tune" id="fr-tune">
          <label>
            <span>Fights counted</span>
            <select
              value={filters.eraStartYear ?? ''}
              onChange={(e) => onChange({ ...filters, eraStartYear: e.target.value ? Number(e.target.value) : null })}
            >
              {ERAS.map((o) => (
                <option key={o.label} value={o.value ?? ''}>{o.label}</option>
              ))}
            </select>
          </label>
          {WEIGHTS.map(({ key, label }) => {
            const v = filters[key];
            const hint = v > 0.55 ? 'More' : v < 0.45 ? 'Less' : 'Standard';
            return (
              <label key={key}>
                <span>{label} <b>{hint}</b></span>
                <input
                  type="range" min={0} max={1} step={0.05} value={v}
                  aria-valuetext={hint}
                  onChange={(e) => onChange({ ...filters, [key]: Number(e.target.value) })}
                />
              </label>
            );
          })}
          <button type="button" disabled={house} onClick={() => onChange({ ...DEFAULT_FILTERS })}>Reset</button>
        </div>
      )}
    </>
  );
}
