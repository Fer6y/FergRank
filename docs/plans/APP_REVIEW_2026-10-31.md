# App review — 2026-10-31

> Status: **REVIEW — nothing implemented.** Full-app review: performance, UI, new features, a
> stats/data-integrity audit, and research into public sources for new advanced analytics.
> Method: a live walk of the running app (desktop 1440px + 375px), three parallel read-only
> reviews (performance on a production build, data audit through the app's own library
> functions, external-source research with live probes), and spot re-derivation of their
> load-bearing claims. Builds on — does not repeat — `UI_REFRESH_PLAN.md` (2026-10-20).
>
> Labels: **V** = verified (measured, read in source, or re-derived) · **R** = reported by a
> review agent, not independently re-checked · **I** = inferred.

## 0. Fix first — the live data is stale, and production is staler

| # | Finding | Evidence | Label |
|---|---|---|---|
| O1 | **The 2026-10-25 weekly ingest aborted at step 1** (`AbortError` on the ufcstats fetch). Nothing after it ran — no recency patch, no official board refresh, no upcoming refresh, no commit. **UFC 333 (Oct 24, Volkanovski vs. Evloev — the FW title) is not in the rankings.** | `~/Library/Logs/fergrank-weekly-ingest.log` line ~6929; latest event in `recent_ufc_fights.csv` is 2026-10-17 (Buckley vs. Malott) | V |
| O2 | **The 2026-10-18 commit never reached GitHub** — `git push` failed on auth ("Password authentication is not supported"; the HTTPS token in the keychain is invalid). `origin/main` is still the 10-11 ingest, so **Vercel production is missing both the Oct 17 and Oct 24 cards.** The 2026-09-06 push failed the same way. | `git rev-list origin/main..main` = 1; log lines 3391, 6914 | V |
| O3 | **The wrapper reports success after a failed push.** `weeklyIngestLocal.sh:58-59` runs `git push \|\| echo "⚠ push failed"` and then unconditionally prints `committed + pushed → Vercel redeploys.` | source | V |
| O4 | **One transient network blip loses the whole week.** 2026-09-20 died on DNS (`ENOTFOUND ufcstats.com`, likely the Mac waking without network), 10-25 on a timeout. `fetchUfcStats.ts` retries only for the PoW cookie (line 119), not on network errors; launchd fires once a week with no catch-up run; nobody is notified. The 9-20 miss was only recovered because the next week's 8-day window happened to reach back to UFC 331 (9-19). | log + source | V |

**Fixes (in order):**
1. Re-auth git (new PAT in the keychain, or switch the remote to SSH) and push the 10-18 commit.
2. Re-run the ingest with a wider window (`--days 15`); the CHANGELOG's 2026-08-03 note: the
   default 8-day window silently skips older cards on catch-up runs. **Don't rely on tomorrow's
   scheduled run (Sun Nov 1, 07:00) to recover UFC 333** — 8 days back from it lands on the
   morning of Oct 24, exactly the card's date, so inclusion is a boundary coin-flip (I).
3. Harden: retry-with-backoff on network errors in `fetchUfcStats.ts`; a second launchd slot
   (e.g. Sunday 19:00 + Monday 07:00) that no-ops if this week's commit exists; discovery
   window = "since the last ingested event date" instead of a fixed 8 days; exit non-zero and
   `osascript -e 'display notification …'` on any failure, including push.
4. Display the real freshness (UI item U1 below) so a stale week is visible instead of silent.

Independent fallback worth knowing: the Greco1899 `ufc_fight_stats.csv` on GitHub is already
current through UFC 333 (V — first row of the live file is Volkanovski–Evloev R1).

## 1. Fighter stats audit

**Verdict: the raw primary data is clean; what the app *displays* is stale or misread for a large
share of ranked fighters.** Three root causes: the missing UFC 333 card (§0); every post-2026-05-16
fight (the recency patch) is invisible to the pace/title/finish-rate displays; and three display
paths misread `Fighters_Stats.csv` fields. Computed through the app's own library functions for all
431 ranked fighters (11 divisions × top 40, less vacancies) plus 23 ufcstats page checks.

### 1a. Wrong on screen for ranked fighters

| # | Finding | Scale + examples | Root cause | Fix | Label |
|---|---|---|---|---|---|
| A1 | **UFC 333 missing** (14 bouts, FW title). | 19 ranked fighters stale. Evloev (FW #2) shows **10-0 with the Undefeated decal and a 10-fight streak** — he lost to Volkanovski; Krylov 12-10 (ufcstats 12-11); Aliev, Temirov, Rowston show unbeaten records after losses; Yan's Elo regressed for a layoff he didn't have. | ingest abort (O1) | catch-up ingest | V (missing) / R (results) |
| A2 | **Pace, per-15, "Last 5" and trend panels ignore every fight after 2026-05-16.** | **224 of 431 ranked fighters (52%)**, 256 bouts — 206 of which *do* have ufcstats metrics. Makhachev's pace window ends 2025-11-15 (fought 08-15); Natalia Silva's ends 01-24 (fought 10-03). | `loadData.ts:165` sets recency rows' `fightTime: ''` → `fightMinutes()` (`advancedStats/core.ts:507`) returns null → bout skipped | carry the finish time (round end) into `recent_ufc_fights.csv` from the ufcstats event page | V (cause) / R (counts) |
| A3 | **Title data stops at 2026-05-09.** 3 of 11 champions (Ulberg, Dern, Natalia Silva) wear the champion decal with **0 title fights**; Gaethje–Topuria, Gane–Pereira, Makhachev–Garry, Van–Pantoja 2, Silva–Wang, Ulberg–Prochazka get no gold halo; title counts undercount (Makhachev 6, Van 1). Post-May 5-rounders also lose main-event credit (`timeFormat: ''`, `loadData.ts:169`). | `title_fights.csv` max date 2026-05-09, last committed 2026-07-04; not in the weekly ingest | add title-fight detection to the ingest (ufcstats marks title bouts; FightMetric JSON too) | V (staleness) / I (which bouts were title fights) |
| A4 | **Finish %, KO/SUB rate and accuracy are frozen at 05-16.** | 90 ranked fighters off by >5 pts vs their traced UFC wins, 50 by ≥10. Navajo Stirling (LHW #3) shows **25%** finish rate (CSV frozen at 4-0) next to a "3-fight finish streak" decal; traced is 3/6 = 50%. Fighters_Stats' KO Rate also excludes doctor stoppages and DQs that the engine counts → 113 fighters' KO+SUB+DEC ≠ 1. | display reads `Fighters_Stats` directly: `fighterProfile.ts` (`stats.finishRate`), `scoringEngine.ts:346`, `upcomingEnrich.ts:170/191`, `compare/page.tsx:81` | derive from the Elo trace, as `getTracedRecord` already does for W-L-D | V (CSV value) / R (counts) |
| A5 | **A profile opened without `?d=` says "Not currently ranked" for 6 ranked fighters — including the LW champion.** Gaethje, Whittaker (LHW #4), Zhang Weili (WSW #1), de Ridder, Rakic, Andrade. Opponent links in `FightHistory.tsx:117` and `CareerSchedule.tsx:147` don't pass `?d=`, so users reach these pages organically. | `resolveDivision()` (`fighterProfile.ts`) falls back to the stale `Fighters_Stats` weight class ("Interim Lightweight" for Gaethje). The same stale field feeds `predictiveRatingAdjustment` → win-prob meters (Gaethje's adjustment 0.00 instead of 5.43; Zhang's 2.28 instead of 20.20). | resolve the division from the ranked pass / official board — **the same resolver P3 needs** to drop `?d=` entirely | V (live: `/fighter/d5ebb51288f99cee` → "Not currently ranked"; with `?d=Lightweight` → ranked) / R (others) |
| A6 | **/leaderboards Grappler and Knockout boards are wrong.** `Fighters_Stats` KD and TD are *already per-fight* (Khabib TD = 4.69 = 61/13; `Sub. Att` is a raw total, 9) but `crossDivision.ts:181-183` divides all three by fight count. Kayla Harrison shows 0.7 TD/fight (true 2.0); Merab drops off the board. Separately, `Head/Body/Leg_%` and `Distance/Clinch/Ground_%` are **position *accuracy*** (landed ÷ attempted — `etl.ts:206-223` aggregates landed + attempted per position), not *share* — yet the grappler score, the radar grappling axis (`fighterRadar.ts:138,160`) and the grapple ramp use Ground_% as "how much of the fight is on the ground". | as stated | don't re-divide KD/TD; recompute *share* = position landed ÷ total landed from the per-fight columns | V |
| A7 | **Per-15 rates from tiny samples shown at full emphasis.** 40 ranked fighters have <3 charted fights or <30 min. Ryan Gandra (MW #24): **307.3 landed/15** = 14 strikes in one 41-second fight; standout badges still fire. Only a footnote caveats it (`PaceTables.tsx:115`). | — | — | suppress standout badges and grey the row below a minutes threshold; show "n min" | R (I hand-checked the Gandra arithmetic: 14 ÷ 0.683 min × 15 = 307) |

### 1b. Silent errors in engine inputs (these change rankings — re-bless deliberately)

| # | Finding | Fix | Label |
|---|---|---|---|
| A8 | **5 recency bouts attached to placeholder ids instead of the real fighter**: Kai Kamaka 2-2-1 (true 2-4-1), Patricio Freire 1-2 (ufcstats lists "Patricio Pitbull"; true 2-2), Aoriqileng ("Qileng Aori"), Rongzhu ("Zhu Rong"). Their opponents were scored against a phantom ~1500 rating. `loadData.ts` re-resolves only `sd:` ids by exact name; never `us:` ids, never the registry aliases/merges. | resolve placeholder names through `getRegistry()` aliases + the merges file | R |
| A9 | **ufcstats recency rows enter the metrics accuracy average as 0.** `hasMetrics: true` but `sigStrPct1/2: zero` (`loadData.ts:170`, `zero = 0` at :145) → a 0 accuracy differential diluting `metricsBonus` for 188 of 431 ranked fighters, by up to ~2.4 Elo before the damper (Jauregui −2.4, King Green +2.0, Tsarukyan +1.7); radar accuracy/control read 0 for those fights. | store null and skip, or ingest sig% (ufcstats has it) | V (cause) / R (magnitudes) |
| A10 | Two Road to UFC quarterfinal rows (05-28/29) are in the Elo sweep; the primary data excludes RTU. | drop in the recency builder | R |
| A11 | 82 fighters who debuted after 05-16 have no roster row (`Fighters_Stats.csv` is frozen); official LW #9 Parnasse and LHW #13 Saidov are unmatched. None has 3 UFC fights yet — **this starts blocking rankings soon**. | the Greco1899 refresh (§5 #1) regenerates the roster | R / I (timing) |

A8–A10 are data-correctness fixes, not model changes, but they move `finalRating`: ship each with
a `validate.ts` diff + intentional golden-master re-bless + CHANGELOG entry.

### 1c. Cosmetic / missing

- **Flags/nationality: 64.3% of ranked fighters** (SOURCES.md claims ~81%) — missing for
  champions Ulberg, Strickland, Van plus Chimaev, Volkov: no `fighter_media.csv` row because the
  registry has no Sherdog id for them. Nationality could come from the ESPN athlete record or
  Wikidata by name.
- Photos missing for 24 ranked fighters (Kuniev HW #7, Rountree, Temirov); height/reach missing
  for 4 (Cortes Acosta HW #10, Riley, Rahiki, Croden); DOB missing for 1 (Sopaj).
- Durability panel ignores DQ losses (Jon Jones shows 0/0/0 against L=1); win-streak decals skip
  no-contests (a convention — label it).
- Raw data: the 1997 Sakuraba–Silveira NC and same-night rematch share one `Fight_Id`; 71 fighters
  have an empty weight class; 48 pre-2000 overtime bouts get wrong minutes (5-min rounds assumed).
- 11 UFC 333 rows in `upcoming_fights.csv` are dated in the past and simply vanish from /upcoming.

### 1d. Checked and clean (R, from the audit's scripts)

No duplicate ids or normalized names; every `Fights.csv` name resolves; no undated fights; results
consistent and every method mapped; round ≤ 5, control ≤ fight time, sig% in [0,1], no negative
counts; **`Fighters_Stats` W/L/D matches `Fights.csv` for all 2,695 fighters**; after loader guards
the only duplicate bout is the genuine Sakuraba rematch; **no NaN/Infinity/undefined in any of
the 431 profile payloads**; ages 20–47, reach 58–84"; ufcstats spot-check **18 of 19 records
match** (the miss is Krylov, explained by A1).

| Ranked-fighter coverage (n=431) | DOB | Reach | Photo | Flag | Nationality |
|---|---|---|---|---|---|
| | 99.8% | 99.1% | 94.4% | 64.3% | 64.3% |

Audit scripts + outputs (re-runnable):
`/private/tmp/claude-501/-Users-scottferguson-Projects-UFergCRankings/45c9d4e5-419c-47db-860f-7b218675144f/scratchpad/audit/`
— scratchpad, not committed; copy into `scripts/` if you want them kept.

## 2. Performance

Measured on a production build (`next start`) unless noted. ISR pages already serve from cache in
2–8 ms and client JS is lean (175–191 KB gz per route, ~175 of it shared framework) — the real
costs are in the dynamic routes and the serverless bundle.

| # | Finding | Fix | Gain | Risk | Label |
|---|---|---|---|---|---|
| P1 | **`/compare` re-parses every CSV on every request.** `predictMatchup` (`fightPrediction.ts:271`) calls `loadAllData()` instead of the memoized `getData()` — ~9.5 MB of CSV per request, and because the data object is new the WeakMap caches miss, so the Elo sweep + pedigree re-run too. Synchronous, so it blocks the instance. | `getData()` | ~300 ms → <1 ms warm per compare (prod: 315–345 ms every request; dev re-timed by me: ~450 ms on 4 repeats vs ~190 ms for a warm profile) | none (display-only; identical `probA` checked) | V |
| P2 | **`boutFlags.ts:37` calls `loadAllData()` a second time** on first use (first `/upcoming` ISR render, chat `get_card`) — 180–350 ms + ~50 MB transient. | `getData().fighters` | one cold-start parse | none | V |
| P3 | **`/fighter/[id]` is fully dynamic** (`private, no-store`) because the page awaits `searchParams` for the `?d=` division hint. Every profile view is server-rendered; ~400 ms per cold instance. | Resolve the ranked division server-side (the rankings are cached); path segment for the rare dual-division case; `generateStaticParams(){ return [] }` for on-demand ISR. Set `prefetch={false}` on dense fighter lists or static profiles will be prefetched 40–66 at a time. | profile views become CDN hits (I) | 7 link sites use `?d=` | V (cause) / I (gain) |
| P4 | **`/api/{rankings,search,fighter,dashboard}` send no `Cache-Control`.** `export const revalidate` is inert on these (reading `searchParams` makes them dynamic). Every slider tick (step 0.05, debounced), division switch and ⌘K query hits a function. | `NextResponse.json(…, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=…' } })` — CDN keys on full URL | most API traffic served from CDN (I) | none to rankings | R |
| P5 | **Every serverless function bundles ~44 MB of `data/`, ~30 MB of it never read** (`regional_fights.csv` 18.9 MB, `raw_fights_detailed` 3.4, `pro_mma_fights` 3.1, `espn_mma_athletes` 1.1 …). Dynamic `path.join(dataDir, filename)` in `loadData.ts:10`, `pedigreeSeed.ts:79`, `promotionGrades.ts:31`, `fighterMedia` makes the tracer include the whole folder. Runtime read set ≈ 14 MB / 23 files. | `outputFileTracingExcludes` in `next.config.ts` | −68% function size, faster cold start (I) | **silent**: an over-exclusion makes `existsSync` false and pedigree/media vanish in prod with no error — the golden master runs on the repo, not the bundle. Verify on a preview deploy. | R |
| P6 | **Avatars over-fetch and bloat HTML.** `FighterAvatar.tsx:51` uses `fill` + `sizes="96px"` for 24–40 px circles; a pixel-only `sizes` makes Next emit all 16 srcset widths. The homepage requests the 256w image for every avatar (V, network log); the srcset strings are 191 KB of the homepage's 427 KB HTML (R). | fixed `width`/`height` per surface (emits 1x/2x only) | `/` HTML 427 → ~264 KB raw; ~125 KB less image transfer per homepage view (R) | none | V/R |
| P7 | **Uncached offline loaders re-read per call**: `buildProspectWatchlist` 77–80 ms (parses `dwcs_analysis.json` twice per render), `buildScoutContext` 58–67 ms, `getRegionalIndex` 39–48 ms. | mtime-keyed cache (ISR-safe, unlike the banned module cache) | only at ISR regen / chat | none | R |
| P8 | Cold start: `sherdog_fights.csv` Papa-parse is 101–135 ms of every cold instance and only 7 of 14 columns are used. | offline slimmed file | ~70 ms/cold start (I) | needs byte-identical golden master | R |
| P9 | `HomeClient` receives full `RankedFighter` objects (50 of the 67 KB dashboard payload) but cards use ~10 fields. | slim DTO | ~40 KB raw | none | R |
| P10 | Minor: `searchFighters` normalizes 2,693 names per query (2–2.5 ms) → precompute; the Elo cache evicts oldest-first at 24 entries, so slider exploration can evict the default sweep → pin it. `/api/chat`: add a moving `cache_control` breakpoint on the latest message so tool-loop iterations 2–8 reuse the prefix (token cost/latency, not CPU). | — | small | none | R/I |

Already fine (R): no `papaparse`/`rankingConfig` in client chunks; largest route chunk (Gauntlet)
10.5 KB gz; daily ISR regeneration ≈ 18 renders × ~0.5 s.

## 3. UI updates

### 3a. Status of the 2026-10-20 UI plan findings (re-walked today)

| UI plan item | Today | Label |
|---|---|---|
| F1 "Why this rank" buried | Still: Topuria profile, WHY THIS RANK at y≈4118 of 5222 px (mobile) | V |
| F2 mobile profile height | 5,222 px for Topuria (5,902 for Volkov on 10-20) | V |
| F3 filter panel fills first mobile screen | Still: champion card starts y≈561 of 812 on Lightweight | V |
| F4 champion name truncates | Still ("Justin Gaet…") — **and the profile hero truncates too** ("Ilia Topu…" at 375px), a sibling the plan didn't list | V |
| F6 Analyst FAB covers scores | Still (covers the #1 row's score on Lightweight mobile) | V |
| F7 radar placeholder | Still dashed "pending" | V |
| F9 contrast | **Now measured — fails.** `--text-muted` #6a6a80 is 3.51:1 on canvas, **3.13:1 on cards**, 2.67:1 on elevated (AA small text needs 4.5:1). `--accent-red` #D20A0A as text is 2.97:1 on cards — under even the 3:1 large-text bar; check where it's used for text (red rank numerals/scores) and use `--accent-red-light` there. | V |

No horizontal scroll at 375px on any page checked (home, division, profile, contender-series);
zero app console errors.

### 3b. New UI findings

| # | Finding | Suggested change | Label |
|---|---|---|---|
| U1 | **"40 ranked · updated 10/31/2026" is the render time, not data freshness** (`RankingTable.tsx:70` ← `generatedAt: now` in `scoringEngine.ts:437`). Today it claims "updated today" while the data stops at Oct 17 and UFC 333 is missing. Violates the project's own "state absence, never guess" rule. Also a hydration-mismatch risk (`toLocaleDateString` on server vs client locale). | "Results through UFC FN Buckley vs. Malott · Oct 17" — the latest event in the loaded data; show it once in the header/footer site-wide. | V |
| U2 | **Champion clamp renders false ties**: LW C/#1/#2 all show **98.8**, MW C/#1/#2 all **97.9** (`scoringEngine.ts:426` lifts a champ's `rankScore` to the top score). Three identical scores read as a dead heat and hide the real gaps. | Show the clamp honestly — a small "belt" marker on the lifted score with the unclamped value in the tooltip, or show finalRating gap to the next row. | V |
| U3 | **No `not-found.tsx`, `error.tsx` or `loading.tsx` anywhere in `src/app`** — a 404 is Next's default pure-black page (off-theme, no nav back), and an engine exception would show Next's default error screen. **Division URLs are case-sensitive and use raw names** (`/division/lightweight` → 404; women's divisions carry `'` and spaces). | Themed 404/error pages; canonical slugs (`/division/lightweight`, `/division/womens-strawweight`) with case-insensitive lookup or redirects. | V |
| U4 | **Nicknames are empty for all 2,695 fighters** (`Nickname` column in `Fighters_Stats.csv` is blank in every row) — DESIGN_VISION's row and hero spec both include them. ufcstats' fighter list carries nicknames. | Add to the weekly ingest; render under the name. | V |
| U5 | **Search has no typo tolerance**: `makachev` → 0 hits (`topuria`, `khabib`, `jon jones` fine). | Edit-distance / token fallback when exact-prefix returns nothing. | V |
| U6 | **/compare opens to an empty box.** | Pre-fill with the next main event (from `upcoming_fights.csv`) plus 3–4 suggested pairings; make the URL the share target. | V |
| U7 | **/contender-series cohort is frozen at the 2025 season** — the 2026 season (Aug–Oct, ~50 bouts) never entered the data; the page's own caveat says so. See §5 #4 for a source that now exists. | — | V |
| U8 | Doc drift in the uncommitted `CLAUDE.md` edit: it says the upcoming `section` column has been empty since ~2026-08, but the 10-18 snapshot has it populated (15 main / 18 prelim / 2 early) and /upcoming renders MAIN CARD / PRELIMINARY CARD again. ufc.com restored the anchors. | Fix the sentence before committing. | V |

## 4. New features (ranked by value × feasibility)

Every item is display-only unless stated; anything touching scoring goes through
`modeling-discipline` and a pre-registered plan first.

1. **Prediction ledger ("Track record").** Freeze each card's win probabilities at ingest time,
   *before* the event (a committed `data/prediction_log.csv` written by the weekly ingest), then
   grade after results: season accuracy, log-loss vs the de-vigged close, calibration chart,
   per-card scorecards. The research harnesses (`cardReport.ts`, `marketGapAudit.ts`) already do
   the math point-in-time; what's missing is the *frozen, public* log — a model can't be
   accused of hindsight if its picks were committed before the fight. Honest by construction:
   the current market gap (+0.05 LL/bout) will show, which is on-brand for a transparency product.
2. **Rank history + "This week's movers".** 29 dated golden snapshots since 2026-06-14 sit in
   git history, each with our rank, score, finalRating **and the UFC's rank** for every ranked
   fighter (V). Backfill a `rank_history.csv` from `git log -p data/golden/rankings_snapshot.json`,
   append one row-set per ingest going forward, and you get (a) the ROADMAP's "tiny inline hero
   sparkline in rank units", (b) a weekly movers page that names the result behind each move,
   (c) "our rank vs UFC rank over time" per fighter. With the martj42 history (§5 #3) the UFC
   side extends back to 2013.
3. **"Where we disagree with the UFC" strip** — already specified as UI plan Phase 3; still the
   single best expression of the thesis on the homepage.
4. **The thesis backtest, published.** With point-in-time official ranks (§5 #3): for every
   past bout between two fighters ranked by both boards, whose higher-ranked fighter won more
   often — ours or the UFC's? Pre-register it (CLAUDE.md research practice). If we win, it's the
   homepage claim with a number; if we don't, it's a CHANGELOG REFUTED entry and a reason to
   look at the official seed. It also unblocks reconstructing `officialBonus` point-in-time in
   `rankedVsClose.ts`, which was skipped for lack of exactly this data.
5. **Matchmaker: "best next fight"** for each top-15 fighter — unbooked, active, not a recent
   rematch, rank-adjacent, closest to a 50/50 ranked-rating win probability. A pure read of
   engine output; shareable, and a natural Analyst tool.
6. **Time machine (historical rankings).** `RANKINGS_ASOF` already freezes the clock but doesn't
   cut fights after the date (`eloEngine.ts:213` filters only by era start) — add a fight-date
   cutoff, use martj42 for historical division membership/champions, precompute yearly
   snapshots offline into JSON (ISR-safe loader). This is ROADMAP Phase 5's unbuilt "All-time
   rankings".
7. **Shareable OG images** (`next/og`) for profile, compare and the disagreement strip ("We rank
   X #3 — UFC has him #9"). Growth lever; static-friendly.
8. **Round-level analytics on the profile and /compare** — cardio/late-round fade index,
   strike defense %, takedown defense %, target × position style vectors. Needs §5 #1.
9. **Missed-weight history + automated fight-week flags** from the FightMetric weigh-in field
   (§5 #4), replacing the hand-kept `bout_flags.csv` that feeds the display-only win-prob overlay.
10. Small: nicknames (U4), fuzzy search (U5), compare pre-fill (U6), on-demand revalidation route
    (ROADMAP stub) — the last only matters once pushes deploy reliably again (O2).

## 5. New advanced analytics from public platforms

Probed live by the research review (R unless marked V by me). Already-on-disk discoveries first —
**several "new" datasets are partly in the repo already**:

- `Fights.csv` already carries per-fight **Head/Body/Leg %, Distance/Clinch/Ground %, Rev** for
  both corners (V — header columns 28–43); `loadData.ts` only reads the career-level versions.
- `scripts/etl.ts` already reads Greco1899's **per-round** `ufc_fight_stats.csv` and sums the
  rounds away (V — line 119, `ROUND` at 264).
- The BFO cache (`research/bfo/.cache`, 1,988 files, 558 with prop text — V) holds **prop odds**
  that `bfoParse.ts` skips (V — `if (!info) continue; // prop/sub-row`).

| # | Source | Unlocks | Depth | Access / ToS | Verdict |
|---|---|---|---|---|---|
| 1 | **Greco1899/scrape_ufc_stats** `ufc_fight_stats.csv` | Per-round KD, sig/total strikes and TD as landed-of-attempted, head/body/leg, distance/clinch/ground, rev, ctrl → cardio/fade index, defense rates, style vectors | 1994 → **2026-10-24** (V: live file starts with UFC 333 R1), ~8,968 bouts, refreshed weekly | GitHub raw CSV, no bot wall; code GPL-3.0, data is ufcstats' | **GO** |
| 2 | **BFO prop odds — already cached** | Method of victory, ITD, goes-to-decision, O/U rounds → finally test the validated finish/ITD read (AUC 0.633) against a market, which the 2026-08-21 CHANGELOG says was impossible | 2021–2026, 192 event pages, ~133k prop rows; pre-2021 legacy format has none | zero new requests | **GO** |
| 3 | **martj42/ufc_rankings_history** | Point-in-time official ranks (0 = champ), all divisions + P4P → thesis backtest, PIT official seed, historical trend chips, rank history | **2013-02-04 → 2026-10-20**, 551 snapshots, ~weekly (V: header + first rows) | raw CSV; **no licence file** (all rights reserved by default) — research use, don't republish wholesale | **GO** |
| 4 | **FightMetric live-stats JSON** (`d29dxerjsp82wz.cloudfront.net/api/v3/event/live/{fmid}.json`, base URL from ufc.com `drupalSettings`) | Per-round target×position, position/control time incl. guard/half/side/mount/back, **official weigh-in weights**, per-round **judge scores**, card segment, bonuses — **and DWCS events, incl. the 2026 season** | Spot-checked 1994 → 2026 | unauthenticated CloudFront JSON; ufc.com ToS bans scraping (the same posture as the existing rankings/cards scrapes); undocumented | **GO** (build-time, cached, polite) |
| 5 | **Fight Matrix ranking snapshots** | External benchmark: our PIT order vs FM's published order at predicting next bouts | 227 monthly issues, 2008 → 2026-10 | robots.txt allows; content copyrighted → research-only, never republish | **GO** (research) |
| 6 | ESPN core API per-fight statistics | Positional advances, takedown slams; athlete `association` = **gym** | ≥2015 | open JSON (same API as the DOB harvest) | MAYBE (gym is the prize) |
| 7 | Wayback `ufc.com/rankings` | Verifier for #3 | 2013 → 2026 | slow CDX | MAYBE |
| 8 | ufc.com athlete pages | Gym ("trains at"), leg reach | current only | ToS bans scraping, crawl-delay 15 | MAYBE |
| 9 | Wikidata P54 (team) | Gym | 15% coverage, dated | CC0 | MAYBE |
| 10 | mmadecisions.com | Judge + media scorecards | long | **robots.txt disallows all** | **NO** — use #4's judge scores |
| 11 | The Odds API / Kaggle sets | — | MMA moneyline only / stale (2024-11) | — | NO |

**Caveats carried from the probes:** FightMetric `ControlTime` semantics need validating against
ufcstats `Ctrl` before use (GSP–Condit reads an implausible 15:00); its event-id space mixes other
promotions. Re-running `etl.ts` against a fresh Greco1899 pull would move `Fights.csv`'s end date
from 2026-05-16 to 2026-10-24 and replace five months of metric-thin recency-patch rows — a data
change that needs a golden-master re-bless and a `validate.ts` diff, not a silent swap.

## 6. Suggested order

1. **Ops (today):** re-auth + push; catch-up ingest for UFC 333; harden the wrapper (§0).
2. **Correctness on screen (display-only, golden master must stay byte-identical):** A5 + P3
   together (one ranked-division resolver fixes "not ranked" champions *and* lets the profile go
   static); A2 (recency fight time); A4 (finish rates from the trace); A6 (leaderboard
   re-division + position share); A3 (title-fight ingest); A7 (small-sample guard); U1 freshness.
3. **Engine-input data fixes (re-bless deliberately, one at a time):** A9, A8, A10.
4. **Cheap perf wins, zero ranking risk:** P1, P2, P6, P4 — then P5 (needs a preview-deploy
   check).
5. **UI plan Phases 1–3** plus U2–U6.
6. **Data:** wire per-fight target/position columns already in `Fights.csv`; then Greco1899
   per-round (§5 #1) → round analytics + a regenerated roster (closes A11); parse cached BFO
   props (§5 #2); nationality backfill for the 35% flag gap.
7. **Features:** prediction ledger → rank history/movers → thesis backtest (pre-registered) →
   matchmaker → time machine.
