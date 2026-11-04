# UI refresh plan — tighten what shipped Jul–Aug 2026

> Status: **PROPOSED (2026-10-20) — not started.** Display-only end to end: every item here
> must leave the golden master byte-identical. Sources: a live walk of the running app
> (desktop + 375px) on 2026-10-20, `DESIGN_VISION.md`, and the CHANGELOG lessons since the
> last UI pass (2026-08-15, the Contender Series tab).

## Why now

The last two months of UI work were feature-additive: Gauntlet in-cage series, career SoS,
prospect provenance, career-stage bands, the scout band, the Contender Series tab. Each shipped
verified, but nobody has looked at the surfaces *as a whole* since. The live walk found the
product thesis (our rank vs the UFC's, and *why*) getting buried under the additions.

## Findings (measured on the live app 2026-10-20 unless marked)

| # | Finding | Evidence |
|---|---|---|
| F1 | **"Why this rank" sits at the bottom of the profile**, below the radar. DESIGN_VISION §5 locked it as top billing directly under the hero. | Volkov profile: hero → next fight → career SoS → dashboard → radar → WHY THIS RANK |
| F2 | **Profile is 5,902px tall at 375px width** (~7 phone screens). Section order is the only navigation. | `document.body.scrollHeight` at mobile preset |
| F3 | **Division page on mobile: the filter panel fills the first screen.** The champion hero starts ~y=560 of 812 and #1 is below the fold. | Lightweight at 375px |
| F4 | **Champion name truncates on mobile** ("Justin Gaet…") while the card has spare vertical room. | Same screen |
| F5 | **NEXT FIGHT card overflows its border on mobile** (the event line runs past the right edge). | Volkov at 375px |
| F6 | **The Analyst FAB covers the score column** on mobile ranking rows. | Lightweight #1 row |
| F7 | **The radar has been "RADAR REWORK PENDING" since 2026-07-03**, rendered dashed and low-opacity on every profile. Three and a half months as a visible placeholder. | `AdvancedAnalytics.tsx:150` |
| F8 | **DESIGN_VISION has drifted from the app.** §1/§4 describe the homepage as a single division table; it is now an all-divisions grid. §5's module order no longer matches (F1). | Homepage, profile |
| F9 | *(inferred, not measured)* W/L form pips and the trend chips are colour-first; the letters are present but small. Worth an accessibility contrast check, not assumed broken. | Visual only |

Zero console errors across home, profile and division at both widths.

## Proposed work, in priority order

Each phase is independent and shippable alone. Phases 1–3 touch disjoint files, so they can run
in parallel sessions.

### Phase 1: put the thesis back on top (profile) — F1, F7
- Move a **compact "why this rank" block** (the existing headline + stacked decomposition bar,
  no bullets) directly under the hero. The full bullet list + breakdown stays where it is,
  linked as "full breakdown ↓". One source: both render from the same `buildWhyThisRank()`
  output. No second derivation.
- **Decide the radar: fix it or cut it.** Recommendation: **cut it** and give its slot to the
  durability + finish-anatomy panels. The pace tables, grapple ramp and strike-ratio panel
  already carry every axis with real units, and a radar that has sat as a placeholder for months
  adds clutter, not information. If the user wants to keep it, the fix is to rebuild axes as
  division percentiles (the same method as the grapple ramp) and drop the dashed treatment.
- Files: `app/fighter/[id]/page.tsx`, `components/AdvancedAnalytics.tsx`, `ProfileRadar.tsx`.

### Phase 2: mobile first screen (division + profile) — F2–F6
- **FilterBar collapses to a single chip on <768px** ("Filters · House algorithm ▾", with a
  "modified" state when any slider is off-neutral) that expands in place. Desktop unchanged.
- **Champion hero on mobile**: name wraps to two lines instead of truncating.
- **NEXT FIGHT card**: event line wraps (`min-w-0` + `break-words`) instead of overflowing.
- **FAB clearance**: bottom padding on list pages equal to the FAB height, so the last row's
  score is never covered. Or shrink the FAB to an icon chip on scroll.
- **Profile section jump bar** on mobile: a sticky row of anchors (Why · Trajectory · Fights ·
  Style · Schedule). Converts 7 screens of scrolling into one tap.
- Files: `FilterBar.tsx`, `ChampionHero.tsx`, `AnalystDock.tsx`, `app/fighter/[id]/page.tsx`
  (jump bar only; coordinate with Phase 1 if run in parallel, since both touch this file).

### Phase 3: make the disagreement visible on the homepage — thesis
- A **"Where we disagree with the UFC"** strip above the divisions grid: the top ~6 fighters by
  |our rank − official rank| across divisions, each a chip linking to the profile. Pure read:
  `buildDashboard()` (`src/lib/dashboard.ts`) already computes each division's full ranking
  (every `RankedFighter` carries `officialRank`) and only then slices to top-N, so the strip
  is computed from the same pass before the slice, with no extra engine run. This is DESIGN_VISION
  §0's "hero stat of the whole app", currently visible only one row at a time.
- Guard: only fighters ranked by *both* boards, so "unranked by UFC" doesn't flood the strip.
  Unranked-by-UFC gets its own optional line ("We rank 4 fighters the UFC doesn't →").
- Files: `HomeClient.tsx`, new `components/DisagreementStrip.tsx`.

### Phase 4: docs + hygiene — F8, F9
- Rewrite DESIGN_VISION §1/§4/§5 to match the shipped homepage and the post-Phase-1 profile
  order. Resolve §9's still-open "trend chip wording" by recording what shipped.
- Contrast check of `--text-muted` on `--bg-card` and of the pip letters (WCAG AA for small text).
  Fix only what fails.
- Optional, separate decision: split `UpcomingClient.tsx` (742 lines). Not a user-visible change;
  do it only if Phase 2 has to touch it.

## Verification gate (every phase)
1. Live in the browser pane at **desktop and 375px**. Screenshot both. Zero console errors.
2. **No horizontal page scroll at 375px** (`scrollWidth === clientWidth`, ignoring the
   intentional nav scroller).
3. **Sibling sweep** before calling a visual fixed: grep for every surface rendering the same
   data (profile vs compare vs upcoming vs prospects). The CompareGauntlet miss (2026-08-10) is
   the precedent.
4. `npx tsc --noEmit`, `npm test`, build (ISR strategies unchanged; pages stay `○` static), and
   **golden master PASS with no re-bless**. A display change that needs a re-bless is not a
   display change.
5. CHANGELOG entry per phase with the before/after measurements above (e.g. mobile profile
   height, first-row y-position).

## Out of scope
Anything touching `eloEngine.ts` / `scoringEngine.ts` / `rankingConfig.ts` scoring keys; the
Phase-3 community layer (ROADMAP); new data sources.
