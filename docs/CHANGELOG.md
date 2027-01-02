# Changelog — dated history & superseded decisions

Newest first. This is the project's memory: how each mechanism got here, what was tried and cut,
and the diagnosis that motivated each change. The **current-state** algorithm spec lives in
`docs/ALGORITHM.md`; values quoted here are the values *at the time of the change* and may have
drifted since — `src/lib/rankingConfig.ts` is always the source of truth for current values.

**Validation snapshots** (`ufc-rankings/validation_*.txt`) are committed evidence tied to entries
below; leave them where they are — scripts diff against them.

---

## 2027-01-01

- **SCORING: one home division per fighter, set by their latest fight.** Defect: the CSV division is
  fixed when the file is built, so anyone who moved later was dropped from the old list (latest fight
  elsewhere) and never joined the new one (class mismatch). **16 fighters** who belonged in a top 40
  were on no list (Page, Santos, Pinas, Luque, V. Oliveira, Dolidze, Costa…), and two the UFC lists
  twice (Pereira, Lopes) were ranked twice. New `homeDivision.ts`; it replaces the old
  two-fights-in-division plus latest-fight test, adds no config key, and leaves every Elo unchanged.
  **Evidence** (fighters with 3+ bouts who had just fought outside their settled division; how often
  the rule named their next bout's division, 2010–18 n=188 / 2019–26 n=185): latest fight
  **79.8% / 58.9%**, wait for two fights 18.6% / 41.1%, move on a win or after two 64.4% / 64.3%.
  Latest fight beats waiting in both halves; the win rule beats it only in the recent half
  (38 vs 48 discordant, not significant) and is more complex, so it was not taken. Known weak spot:
  since 2019, 55% of fighters who LOST the first bout in a new division went straight back.
  Impact: 16 in, 2 second listings out (LHW and FW #2), the rest of the exits ranked #37–40. Profiles,
  search, prospects and prediction adjustments follow the same division. Golden master re-blessed.
  Revert step 3 of `homeDivision.ts` if the CSV is ever rebuilt with each ingest.
- **DATA FIX: two Dec 12 women's bouts carried `Women&#x27;s …` as their division**, introduced by this
  day's own ingest: ufcstats now escapes apostrophes and the parser did not decode them. The bouts
  counted as weight moves, so Shanelle Dyer fell off the strawweight list and Hill, Montague and
  Cavalcanti were 3–4 Elo off. Parser decodes names, divisions and titles; the saved pages were
  re-read offline and only those two rows changed. Test added to `gate.test.ts`.
- **Ingest: December cards recovered; a second ufcstats markup change was losing them silently.** The
  first live run since the 2026-12-28 gate fix cleared the gate and downloaded every missed card, then
  reported success with zero new bouts: the bout rows now carry `data-href` (relative) where they had
  `data-link`. Both are accepted, and a listed card that parses to 0 bouts is now a hard error, since
  even an unfought card lists its bouts. Test added to `gate.test.ts`. Re-read offline from the saved
  pages: 26 new bouts (Dec 5: 14, Dec 12: 12, 1 NC skipped); Nov 21 re-parsed to the same 12. Official
  ranks, upcoming cards, odds and the golden master (asOf 2027-01-01) refreshed with them.
  **Two existing ranking rules this data exposes, left unchanged:** (1) ufc.com now lists Alex Pereira
  (LHW 4, HW 3) and Diego Lopes (FW 2, LW 3) in two divisions, so we rank them in both, for the first
  time; (2) Mairon Santos (was FW #13) and Damian Pinas (was MW #19) won one division up, so the
  latest-fight check drops them from home and nothing places them in the new division.
- **Broadcast design shipped on the division and fighter pages; the red header is site-wide.**
  Display-only: golden master passes with no re-bless, and division pages are still prerendered with
  daily ISR. Spec in `DESIGN_VISION.md` §2.5; styles scoped to `.fr` in `src/app/broadcast.css`. The
  Stats desk mockup's diverging gap bars were declined and are not built. Every existing feature was
  kept, and "why this rank" moved back directly under the hero, where DESIGN_VISION §5 had it locked.
  Six components only the old division page used were deleted (RankingTable, FighterCard, ChampionHero,
  FilterBar, DivisionSelector, ScoreBar). New `divisionView.ts` is the one assembly step for the page
  and `/api/rankings`, so the filtered and default views cannot drift.
  Fixed on the way: the rating chart's hover highlight used the true pre-fight Elo on the results-only
  line; long-retired fighters opened on a blank chart; its rating axis scrolled out of view; and a real
  0% finish rate showed as missing.
  Verified at desktop and 375px with no sideways scroll on any route, and Grant Dawson's career bars
  recomputed from `Fights.csv` to an exact match. Those rates cover fights with full stats only:
  recency-patch rows carry no fight time, so the newest bouts are absent, and the caption now says so.
- **Fixed: the official-rankings name fallback treated "Jr." as a surname.** The 2026-07-31 fix made
  /upcoming strict but left `getLastNameFirstInitial()` keying "Levi Rodrigues Jr." and "Lance Gibson
  Jr." both as `jr_l`, so the forgiving last-name + first-initial step could match them. The suffix
  (Jr/Sr/II–V) is now stripped on both the index and the lookup side by one shared
  `stripGenerationalSuffix()`, replacing two private copies. Latent, not live: all 176 names on the
  current official list resolve exactly as before, and the golden master passes with no re-bless.
  Three regression assertions added to `display.test.ts`.

---

## 2026-12-29

- **Weekly ingest now catches up on missed weeks by itself.** The fixed 8-day discovery window meant
  any card missed during an outage stayed missing unless someone passed `--days N`. With no `--days`,
  step 1 now looks back to the newest card already in `recent_ufc_fights.csv` (8-day minimum); the
  names + date merge makes re-pulling that card harmless. `--days` still overrides. Tested offline;
  not yet run against the live site, and the Dec 5 and Dec 12 cards are still to be ingested.
- **Landed the 2026-09-12 division/gender fix (entry below), which had sat uncommitted in a worktree.**
  Code, tests and docs only: its rebuilt `upcoming_fights.csv` was stale and was left behind. Golden
  master passes with no re-bless. The section-anchor part is now defensive: on 2026-12-29 ufc.com's
  Jan 16 page used bare ids again (Jan 23 and UFC 336 had none), and the old and new parsers gave the
  same split on all three.
- **Scheduled push failures diagnosed, not fixed:** git on this Mac has no GitHub login in the
  keychain (`git push --dry-run` fails the same way outside launchd), so the job commits locally only.

---

## 2026-12-28

- **Weekly ingest outage (2026-11-29 → 12-27, five runs) diagnosed; ufcstats fetcher fixed. Data not
  yet backfilled.** ufcstats kept its transparent SHA-256 proof-of-work but changed the page: the
  difficulty is now a literal `target="00"` instead of `new Array(2+1)`, so `clearChallenge()` threw.
  Not a CAPTCHA or block; robots.txt is `Allow: /`. Two further failures sat behind it: the site now
  301s to `https://www.ufcstats.com`, which turns the proof POST into a GET, and `parseEventsList`
  only matched bare-host links, so www links would have parsed to zero events and reported a clean
  "no new cards" week. Fixed: both challenge forms, canonical host, host-tolerant links, no followed
  redirect on the POST, and a hard error when the events list is empty. New offline suite
  `scripts/ufcstats/gate.test.ts` is in `npm test`. Verified against the captured live challenge page
  with a stubbed network; the live crawl itself had not been run when this was written.

---

## 2026-11-04

- **Security: Next.js 16.3.0 → 16.4.5; `npm audit` production scope 6 → 0 (was 1 critical, 4 high,
  1 moderate).** The 16.3.0 install sat inside advisories for unauthenticated remote code execution
  (several via the Image Optimization API, which this public app uses for fighter photos). Not
  individually triaged for reachability: one is Windows-only and the upgrade was the answer either
  way. `eslint-config-next` moved with it; `npm audit fix` cleared the transitives without `--force`
  (sharp 0.35.5, zod 4.6.7, nanoid 3.3.20). **Left alone deliberately:** 8 moderate dev-only
  advisories in the eslint toolchain, whose only offered fix is downgrading `eslint-config-next` to
  15.x. Verified: typecheck, `npm test`, golden master PASS with no re-bless, build route table and
  ISR strategies identical to a pre-upgrade build taken minutes earlier, all 15 routes/APIs 200 in
  the dev server, Evloev profile + photo through `/_next/image` at desktop, division page at 375px,
  zero console errors, and a live `/api/chat` tool turn. `npm run lint` reports 4 errors in `research/`
  scripts the upgrade did not touch (not in CI; assumed pre-existing, not re-run on the old version).
- **Fighter photos: ranked fighters with no photo 26 → 0, dead links 1 → 0 (430 ranked).** The
  gaps were data, not rendering: `buildUfcPhotos.ts` last ran 2026-06-14 and was never in the weekly
  ingest. Four defects fixed in it: (1) eligibility read `registry.fightCount`, frozen at build (Aaron
  Pico, Kuniev read 2 fights while ranked) — now live fight counts, plus anyone with a fight in the
  last 3 years so /prospects and /upcoming get photos; (2) suffixed names were unmatchable — "Jr" was
  taken as the surname while `FILE_NOISE` strips it from filenames (Rountree); (3) hyphens collapsed
  ("Jean-Paul" → `jeanpaul`), now split on both sides and kept in slugs; (4) slugs a name can't predict
  (`mairon-santos-alves`, `montserrat-rendon`) now fall back to UFC's athlete search, gated on the
  page's own `<title>` naming the fighter AND the filename carrying their first name plus a title
  token, so an opponent's image on the page can't pass. 153 more fighters resolved; 0 previously-ok
  rows changed. Cascade changed to UFC headshot → UFC full-body → Commons: the optimizer's fetches
  get 429s from Wikimedia under load (initials fallback), and all 5 ranked fighters on Commons had a
  UFC full-body. The photo refresh now runs in the weekly wrapper (non-fatal) and its files are in
  the commit list. Display-only: golden master PASS, no re-bless. Not in scope: 154 of 430 ranked
  fighters still lack a flag.
- **`weeklyIngestLocal.sh` no longer reports "committed + pushed" after a failed push.** It had done
  so on 2026-10-18 and 11-01. The push auth itself is still broken; see `APP_REVIEW_2026-10-31.md` O2.
- **Tooling clean: `npm run lint` 0 errors/0 warnings, full `npm audit` 0.** Lint: type/const/expression
  fixes in five `research/` scripts, no behavior change. Audit: the 8 moderate advisories all traced to
  one package, minimatch <11.0.1 under typescript-estree; pinned with a scoped override (`^11.0.4`)
  instead of the downgrade to `eslint-config-next` 15.x that `npm audit` offered. That is outside
  typescript-estree's declared `^10.2.2` range, so drop the override once it allows 11. Lint running
  clean is the evidence it works.

---

## 2026-09-12

- **DATA/LOADER FIX: divisionless roster rows placed from the fight record; the upcoming-card
  gender guard stops reading the scraper's default as fact; ufc.com section anchors re-matched.
  Display-only end to end — golden master PASSES byte-identical at asOf 2026-09-06, no re-bless.**
  Prompted by /upcoming rendering no model read for JJ Aldrich vs Regina Tarin (Noche UFC,
  2026-09-12): `upcoming_fights.csv` carried a blank `fighter2_ourId` for Tarin even though she
  has a roster row (`eb6ce9814e356bfb`), a 2026-02-28 UD over Ernesta Kareckaite in the primary
  `Fights.csv`, and an Elo (1512).
  **Diagnosis corrected the premise on both counts.** (1) Name resolution never missed — a dry
  run of `buildUpcomingFromUfcCom.ts` printed `dropped cross-gender match: "Regina Tarin"
  (Women's Flyweight) → Regina Tarin`. Her roster row has a BLANK `Weight_Class` and
  `Gender=Male`, and the builder's sanity guard ("a women's bout must not resolve to a men's
  fighter") read that placeholder as evidence and threw the resolved id away. (2) The row was
  NOT created by the recency patch's `sd:` resolution — `loadData` never writes roster rows
  and the fight is primary data; `git log -S` puts the row in the initial commit, i.e. the
  Greco1899 scrape → `scripts/etl.ts`, which leaves `Weight_Class` blank when a fighter's UFC
  bouts were all contested outside a named division and then DEFAULTS `Gender` to "Male".
  Measured: **71** such rows, all "Male"; 67 are 1994–99 open-weight tournament fighters, and
  four are modern catch-weight cases — Tarin (vs a Women's Flyweight, so the only woman among
  them), Christian Edwards (2026-05-16 vs a LHW), Mark Vologdin (2 bouts, one at Bantamweight),
  Joe Jordan (2006 vs a LW). Her bout's own class is **Catch Weight** (not Women's Flyweight),
  so "set the division from the fight's weight class" was also not directly available.
  **Fix 1 — a load-boundary guard, not a CSV edit and not the recency builder**
  (`inferMissingDivision` in `loadData.ts`, applied in `loadAllData` after fight histories are
  built, logged as `[loadData] division inference: N …`). For a roster row with a blank class:
  the most recent dated bout in a NAMED division ("Interim " stripped) wins; else, if the most
  recent bout was a **catch-weight** bout, the opponent's roster division — a catch-weight bout
  is contested at a negotiated limit beside a division and the two corners share a gender by
  definition; else it stays blank. **"Open Weight" deliberately infers nothing**: the 1994–99
  tournaments had no divisions, so an opponent's later-assigned class is not evidence about the
  fighter — those 67 rows stay blank (the honest state), which also keeps them out of the
  3+-fight division display pool (`grappleGradient`'s percentile ramp) rather than adding eight
  1990s heavyweights to the HW percentile pool. Only `ALL_DIVISIONS` values are accepted; gender
  follows the inferred class. Result on the current data: exactly the 4 modern rows are placed
  (Tarin → Women's Flyweight/Female, Edwards → LHW, Vologdin → BW, Jordan → LW); all have ≤2 UFC
  bouts, so none can clear `minUFCFights` — scoring-neutral by construction, which the golden
  master confirms. Fixing the CSV directly was rejected (the weekly scrape would re-emit the
  same shape for the next catch-weight debutant) and so was the recency builder (it does not
  create roster rows).
  **Fix 2 — the guard itself, generic** (`crossGenderMismatch`, split into
  `scripts/ufcstats/upcomingResolve.ts` so it is unit-testable): the roster `Gender` is evidence
  ONLY when the row also carries a `Weight_Class`. A divisionless row's "Male" is the scrape
  default, so the guard stays silent instead of trusting it — belt-and-braces with Fix 1 for the
  rows inference can't place.
  **Fix 3 — found while rebuilding: ufc.com's card-section anchors are back, with a Drupal
  uniqueness suffix** (`id="main-card--2"`, because the page also embeds a `"id":"main-card"`
  settings blob). `parseEventCard`'s exact `id="main-card"` match missed all three, so a rebuild
  would have silently REGRESSED the committed snapshot from 6 main / 7 prelim (Sept 12) and
  5/4/4 (UFC 331) to 37 unlabeled. The anchor match is now `id="<id>(--N)?"` (the closing quote
  keeps the `main-card-id` how-to-watch tab from matching; nav links are `href="#…"`). Self-test
  on the saved live pages: Sept 12 6/7, UFC 331 5/4/4 (both identical to the committed split),
  and the Sept 26 card — 11 unlabeled in the committed snapshot — now 6 main / 5 prelim, in the
  real card order. `SOURCES.md` §1D's "empty since 2026-08" note updated.
  **Snapshot rebuilt** (`upcoming_fights.csv`, 37 bouts, 17 main / 16 prelim / 4 early, 67/74
  resolved — was 66/74): Aldrich–Tarin carries `eb6ce9814e356bfb`; the only other diffs are two
  ufc.com name spellings ("Sean King III", "Ilimbek Akylbek"), both still legitimately unresolved
  debutants.
  **Verified live**: `/api/upcoming` returns `prob1 = 0.470` (Aldrich) for the bout with
  `section: prelim`; `/api/fighter/eb6ce9814e356bfb` reads Women's Flyweight / Female; /upcoming
  renders the bout with a win-probability meter; zero console errors. New suites
  `scripts/loadData.test.ts` (11 assertions — the three inference rules, open-weight and
  non-division opponents refused, existing classes never overwritten) and
  `scripts/ufcstats/upcomingCards.test.ts` (11 — bare + suffixed + absent anchors, the
  two-class-nodes-per-bout layout, the guard's four cases) wired into `npm test`; typecheck,
  all suites, build and golden master pass.

---

## 2026-09-01

- **MARKET-GAP SWEEP (pre-registered, multi-agent): six untested closing-line candidates
  measured in parallel; NOTHING cleared the gate, nothing ships. Two directional survivors
  and one regime-shift flag recorded.** Plan, candidate definitions and the verdict rule
  (held-out affected t ≤ −2, unaffected t < +2, sign stability) committed in
  `docs/plans/MARKET_GAP_SWEEP_PLAN.md` (commit 082d36f) BEFORE any test ran. Harness =
  the skidStudy/trendStudy construction (PIT ratings + PitAdjuster + predictFight,
  Shin de-vig, production-logit offset, symmetrized, fit <2024 / score 2024+,
  pair+date dedupe → 1,532 bouts, 1,188/344 split). Each candidate ran as an independent
  subagent writing its own script under `research/backtest/mgs/`; every result at
  |t| ≥ 1.5 (and T2) was re-run and re-derived by an independent adversarial verifier
  (own logistic solver, per-bout dumps, hand-traces from raw CSVs) — all upheld.
  **Baseline re-confirmed first** (`marketGapAudit.ts` unmodified): gap +0.0504 LL/bout
  (t 6.71, n=1,552), acc 62.1% vs the market's 68.1%; structure unchanged from
  2026-08-27 (fav under-stated in every chalk band, 0–2-prior newcomers the biggest
  mass, skidding favourites the worst named slice); `last100.ts` at NBOUTS=500: pick
  disagreements market-right 70 / model-right 46.
  **FLAT (3):** REACH differential — train +0.021/inch collapses to ≈0 on 2024+
  (descriptive tails are real: ±4"+ reach won 54.9%/45.1%, but the market already
  prices them closer than we do, and the residual vs the close is t 0.11).
  COMMON-OPPONENT net record — flat on BOTH offsets (±0.2 t); folk transitivity is
  already inside Elo's structure. TITLE/champion edge — flat and underpowered
  (affected held-out n=11 < the pre-registered 25 floor; the one cell worth
  remembering: champion underdogs won 50.0% vs the market's 36.8%, n=14, far too thin).
  **DIRECTIONAL (2), recorded in `winProbModel` breadcrumbs, not shipped:**
  (1) SOUTHPAW-vs-orthodox — sign-stable and strengthening (+0.126 train → +0.199
  held-out refit, t −0.64): southpaws won 53.3% of 392 mixed-stance bouts, the model
  (which reads no stance) priced 50.0%, the market 52.0%. Needs ~4–5× the affected
  sample. (2) CHIN/POWER career rates on the MONEYLINE (the finishSignal features,
  validated 2026-08-21 for ITD props only) — both coefficients NEGATIVE, sign-stable
  (t −1.12): the engine already OVER-credits finishers as moneyline picks
  (finish-weighted K + metrics finish threat), and often-finished fighters underperform
  our price. That is the THIRD independent convergence on the loss-method/damage-taken
  family (skid M3 2026-08-18, recentFinished 2026-08-27) from a third construction —
  now with the sign nailed down: the value is fading damage-takers, not boosting
  finishers. Re-test rides skidStudy's standing condition (another year of odds); any
  combined term owes a double-count audit vs `finishMultipliers`, the disabled
  `powerEdgeCoef`, and `metricsWeights.knockdownRate`/`submissionThreat` (verifier
  addition).
  **RETUNE arm (retune-before-add), FLAT with a flag:** `winProbDenominator` sweep
  {120–160} — confirm-half surface within 0.0012 LL of the current 140, temperature ≈ 1.0
  re-confirmed, no re-anchor. `overlayShrink` sweep {0.45–1.0} — choose half (<2024)
  keeps the current 0.65, but the 2024+ half is MONOTONE toward NO shrink (s=1.0
  t −2.20, overlay-live LL 0.6217→0.6140): the same regime-shift shape the shade floor
  showed before its confirmed removal. Stays per the both-halves rule; breadcrumb at the
  config knob with the re-test condition (re-run with 2024+ as the choose half once
  another year of odds exists). Arm-0 of the sweep reproduced production probabilities
  with exactly 0.0 error on all 1,532 bouts before any arm counted.
  **The honest headline stands:** no knob setting in either grid recovers more than
  ~0.008 of the ~0.05 LL/bout gap to the close — the gap is information/ordering
  (newcomers, damage assessment, stance/anthropometry the market reads and we partly
  don't), not scale. Verifier-corroborated caveat carried on all harnesses: draws enter
  as fav-losses (inherited trendStudy behaviour, identical across paired arms).

- **TREND STUDY (pre-registered): 4–6 fight performance trajectories are mostly FLAT;
  the one directional survivor is — again — how the losses happened. No scoring change.**
  Plan, features, both offsets and the verdict rule committed in
  `docs/plans/TREND_STUDY_PLAN.md` (commit f648ca5) BEFORE
  `research/backtest/trendStudy.ts` ran. Question: does the *direction* of recent
  per-fight stats (the metrics composite reads only the recency-weighted LEVEL) carry
  information beyond the production win probability? Harness = the skidStudy
  construction (PIT ratings + PitAdjuster + predictFight, orientation-symmetrized
  offset-logit, fit <2024, score 2024+), 1,532 odds-matched bouts pair+date-deduped
  (this study dedupes the BFO duplicate-slug bug; older harnesses don't).
  **FLAT**: strike-differential trend (t −0.40; win rate runs just 47.5→50.0% across
  quartiles and both model and market already price it), absorption trend (sign flips),
  KDs-conceded (sign flips). The opponent-Elo-trend control (T5) confirms the strike
  trend is noise, not a schedule artifact hiding signal.
  **DIRECTIONAL, not shipped**: `recentFinished` — count of KO/SUB losses in the last
  6 bouts. Sign stable and strengthening across halves (−0.064 train → −0.146 held-out
  refit), held-out ΔLL −0.0027 but t = −1.26 vs the pre-registered t ≤ −2. The
  descriptive cell: fighters finished 3+ times in their last 6 won **30.7%** of next
  bouts while the model priced them **41.4%** and the market **42.1%** (n=140) — the
  market-offset fit is also negative in both halves (−0.126/−0.099), i.e. even the
  market may slightly under-fade the badly-finished, though far below significance.
  **Convergence worth carrying**: this is the SAME shape as the skid study's M3
  (2026-08-18) from an independent feature construction — loss METHOD carries signal,
  loss/trend COUNTS don't. Elo scores every loss 0; the method column knows the
  difference. Two directional results pointing at one mechanism, neither clearing its
  gate alone. Re-test both together once another year of odds exists (the skid plan's
  standing condition); a combined damage-taken read is the candidate if they confirm.
  Hand-verified: halfTrend units + two concrete fighters traced end-to-end (Shamrock
  2006 recentFinished=3 with the S-DEC loss correctly excluded; trend arithmetic exact).
- **NEGATIVE (clean): recency-sharpened finish rates LOSE to career rates.**
  `research/backtest/finishRecency.ts` (Part 2 of the same pre-registration): last-6
  finish/finished rates vs the career rates the 2026-08-21 finish study validated,
  same pool (n=3,902), same three constructions. Career wins everywhere:
  finisher-vs-chin→ITD AUC 0.633 vs 0.615 (blend 0.627), KO-threat→KO 0.634 vs 0.617
  (and last-6 loses quartile monotonicity there). **Finish propensity is a trait, not
  a form state** — more sample beats more recent. The career-rate read stands as the
  display-grade ITD signal; do not re-propose recency-weighting it from intuition.
- **Market-gap audit re-run (context for the above)**: gap +0.0504 LL/bout (t 6.71,
  n=1,552), fractionally better than 2026-08-18's +0.0511. Structure unchanged: fav
  under-statement in every chalk band (bias −10.7 → −19.4pt vs the market's −3), worst
  slices still skidding favourites (acc 48% vs 66%), 80%+ chalk (gap +0.121), 0–2-prior
  newcomers (n=684, the biggest mass), 18mo+ layoffs, women's SW. Divergence table:
  the market is right on BOTH sides of any disagreement — re-confirms 2026-08-21's
  "the edge column is a bias readout, not a value signal".

---

## 2026-08-21

- **REFUTED: betting the model's disagreement with the closing line. Measured
  ROI −15.7% over 269 bets. No scoring change; three new research scripts.**
  Prompted by a user asking for a card readout with "where would you bet for
  value" — the answer given on 2026-08-20 named four plays generated by the rule
  *back the side where the model beats the de-vigged close by ≥13pt*. That rule
  had never been tested. It loses:
  `research/backtest/disagreementSlice.ts` (1,524 odds-matched decisive bouts,
  point-in-time ratings, closing prices) → **269 bets at ≥3 priors, 92-177,
  ROI −15.7%, hit rate 34.2%**; without the prior filter 580 bets, ROI −14.4%.
  **The mechanism is the market-gap audit's bias, read backwards.** Because the
  model systematically under-states the favourite (2026-08-18), "model − market
  ≥ +13pt" resolves to *back the underdog* almost every time — and the slice
  table shows the model is simply wrong there. Where the model sits ≥25pt under
  the favourite (n=125) the favourite realizes **74.4%**, the market said
  **73.2%**, the model said **42.2%**. At 15–25pt under (n=301): 70.1% realized
  vs market 69.3% vs model 50.0%. **In every slice the market lands within
  ~1.5pt of the truth and the model is off by up to 32pt** — the disagreement
  carries no information, it IS the bias. Flat-betting the model's side returns
  −13% to −16% in every bucket. Corroborated at the model level by
  `last100.ts` at NBOUTS=400: market 68.8% acc / 0.6179 LL vs ranked+overlay
  63.5% / 0.6535, t = 2.38 against the model, and pick disagreements running
  **market right 57, model right 36**. Breadcrumb: the edge column of a card
  report is a bias readout, not a value signal — do not re-derive these bets.
- **CONFIRMED (display-grade): the finish/ITD read is real.**
  `research/backtest/finishSignal.ts` builds point-in-time finish-win and
  times-finished rates off `FightTrace` (strictly prior bouts — the settled
  career rate on a profile today contains the outcome) over 3,896 bouts with
  both corners ≥3 prior UFC fights. Base rates ITD 50.3% / KO 33.1%. All three
  candidate signals are **monotone across all four quartiles**: both-are-finishers
  39.0→62.9% (AUC 0.603), finisher-vs-chin 36.3→66.8% (AUC 0.633), and
  KO-threat → KO specifically 21.7→48.4% (AUC 0.634). A `CARD_DATE=` mode scores
  an upcoming card against the same bands from the SAME function bodies, so the
  calibration and the application cannot drift (the CompareGauntlet lesson
  applied in advance). **Deliberate limit recorded with it**: we hold no
  ITD/method prop odds, so this establishes the read is real and says nothing
  about beating a bookmaker's price — books price finish rates too, and after
  the moneyline result the prior should be that they are efficient here as well.
  Display/analysis only; feeds nothing.
- **New: `research/backtest/cardReport.ts`** — single-card model-vs-market
  scorecard (point-in-time, dedupes duplicate BFO slugs, grades a mechanical
  betting rule at closing prices). Run on UFC 330 (2026-08-15, 10 matched
  bouts): market 60% acc / 0.9016 LL, pure Elo 40% / 0.8751, ranked+overlay
  40% / 0.9378 — a chaotic card where four favourites lost, including Orolbai
  at 1.07. The withdrawn rule went 2-4 there for **+5.25u**, of which **9.00u
  came from one 9.00 longshot (Wells)**; excluding it the same six picks return
  −2.75u. Recorded as the worked example of why an n=6 card result is noise
  against a 269-bet measurement.
- **DATA BUG (pre-existing, partly cleaned): BestFightOdds lists some events
  under TWO slugs with identical lines, and the row-keyed harnesses
  double-count them.** Found while building the above — `last100.ts` printed
  Tresean Gore's bout twice inside one 400-bout sample. Cause: `refreshRecent.ts`
  merges by SLUG, so when BFO carries a second listing for the same card both
  survive. Measured across `bfo_odds.csv`: 26 bouts duplicated (26 extra rows of
  1,910), confined to `ufc-329` (14) and `ufc-330` (12). **The `ufc-330-4297`
  half was introduced by a refresh run on 2026-08-20 and has been removed** —
  verified first as pure redundancy (identical bout set, zero differences in
  date/odds/n_books vs `-4237`), leaving `bfo_odds.csv` byte-identical to the
  last ingest. The pre-existing `ufc-329` pair is left alone. Small enough not
  to move any published finding, but it inflates recent-window samples
  specifically, which is where the newest cards live. The three new scripts
  dedupe by fighter-pair + date; `last100.ts`, `marketGapAudit.ts` and the rest
  still do not. Real fix is at the merge boundary in `refreshRecent.ts` (dedupe
  on pair+date, not slug) when someone next touches the odds pipeline.
- **Pre-registered card record**: `research/picks/2026-08-22-sacramento.md` —
  the retraction, the calibrated finish projections, and a grading rule fixed
  before the event, per the skid-study pattern.

---

## 2026-08-18

- **SKID STUDY: DIRECTIONAL, no ship — the signal is HOW the losses happened, not the skid.**
  Follow-up to the market-gap audit's worst slice (fav on a 2+ loss streak: acc 47% vs the
  market's 66%). Plan, exact features and the verdict rule pre-registered in
  `docs/plans/SKID_STUDY_PLAN.md` (commit e2db5d9) BEFORE `research/backtest/skidStudy.ts` ran —
  including the trap the plan named in advance: the two audit slices point in opposite naive
  directions, so only an orientation-symmetrized offset-logit (production logit as fixed offset)
  can say whether skid status carries information beyond the model. It mostly doesn't in
  aggregate: **skidders won 42.4% and the model priced them 41.1%** (market 43.4%) — the skid
  flag alone is flat (t −0.42) and the "market forgives losses to elites" quality term is
  **REFUTED** by a sign flip across halves (train +0.218 → held-out −0.014). The real structure
  is loss METHOD: **decision-only skidders won 51.9% of their next bouts while the model priced
  them 40.9%** (market 47.3% — even the market under-prices them), against **38.3%** for
  finish-heavy skids. The pre-registered M3 (skid + finished-fraction) is the one candidate
  that behaves: coefficients agree and strengthen across both halves (train [+0.52, −1.05] →
  held-out refit [+0.87, −1.65]), held-out affected-slice LL 0.6190 → 0.5967 with unaffected
  bouts untouched — but t = −1.43 misses the pre-registered t ≤ −2 at n=80, so per the rule it
  is **DIRECTIONAL: recorded, nothing ships**. Breadcrumb added in `rankingConfig.winProbModel`;
  re-test by re-running the script (same rule) once another year of odds exists. Deeper
  mechanism worth carrying: Elo scores every loss 0 — a competitive decision defeat and a
  30-second KO are identical to the sweep — while the method column knows the difference; if
  M3 confirms at the re-test, the candidates are a bounded overlay term or a core-level look at
  the finish multiplier on the LOSS side (each needing its own gate + double-count audit vs
  finish-weighted K).

- **MARKET-GAP AUDIT + two shipped fixes: the provisional shade neutralized and the ESPN
  birthdates wired into `fighterAges` — together −0.016 LL/bout on 2023+ (t = −3.5), ~a quarter
  of the closing-line gap in the current regime. Both display/win-prob only; golden master
  PASSES unchanged.** New diagnostics (`research/backtest/marketGapAudit.ts`,
  `calibrationDecomp.ts`, `gapProbes.ts`, `gapProbes2.ts`) scored the production surface
  (ranked ratings + overlay, PIT-reconstructed) against the de-vigged Shin close on all 1,544
  odds-matched bouts: gap +0.0576 LL/bout (t 7.6), acc 60.7% vs 68.1%.
  **The headline diagnosis**: the model under-states the favourite in nearly every slice
  (bias −10…−24pt vs the market's ~0) — but a temperature fit came out ≈1.0 (0.96 production /
  0.90 pure Elo, temporal split), so it is NOT a scale problem and no re-anchor of
  `winProbDenominator` is warranted. It is an information/ordering gap: on pick disagreements
  the market is right ~2:1, and on the third of bouts where we sit ≥15pt under the line the
  favourite realizes 73.8% vs the market's 72.4% (we said 49.8%).
  **Fix 1 — `winProbShadeFloor` 0.25 → 1.0 (shade inert).** The 2026-08-11 shadeFloorTest's
  pre-registered re-test condition ("re-run with 2023+ as the choose half once another year of
  odds exists") is now met, and the sweep is MONOTONE toward no shade in BOTH halves: choose
  2023-01→2024-08 (n=204) LL 0.6619→0.6301, confirm 2024-09+ (n=134) 0.6557→0.6348; flat on
  2021–22 (+0.004, t 0.5). Mechanism: UFC newcomer bouts are not coin flips — matchmaking
  creates real favourites — so pulling thin-sample bouts toward 0.5 punished the informed side.
  Knob + mechanism stay for a regime flip; re-lower only via a two-half sweep (pooling
  mis-picks, per the original test). `engine.test.ts` shade assertions made config-relative.
  **Fix 2 — ESPN merged DOBs as a `fighterAges` fallback.** 29% of odds-matched bouts ran with
  the age overlay dark (a side missing from `canonical/fighter_dob.csv`) and that slice had the
  audit's widest accuracy gap (55% vs 68%); 99% of the missing fighters were already in
  `data/regional_dob_merged.csv`. The fallback is token-sorted-name-keyed, attaches only when
  the name is unambiguous on BOTH sides, and canonical always wins. Counterfactual with
  production coefficients (no fitting): −0.011 LL, +3.9pt acc on age-dark 2023+ bouts (t −2.5).
  296 roster fighters gain a verified age (spot-checked: Arnold Allen 1994-01-22 ✓, Dooho Choi
  1991-04-10 ✓). Visible correction: /prospects re-tiered 89/12 → 79/21 — fighters 32+ whose
  unknown age silently defaulted them to "prospect" now land in NEW TO THE UFC, which is the
  age-primary rule finally fed.
  **After both** (marketGapAudit re-run): global gap +0.0576 → +0.0511, acc 60.7% → 62.1%, the
  80–90% calibration bin within 0.6pt of realized (was −4.7), 2024 gap ≈ 0.000 (n=55), 2023
  +0.065 → +0.047, 2025 +0.088 → +0.064. Verified live: Allen's profile shows 32 yrs, /upcoming
  and /prospects render, zero console errors; typecheck, all suites, build (ISR unchanged) and
  golden master all pass — the ranking output is untouched by construction.
  **Trends mapped for later, each needing its own pre-registered gate** (in the audit output):
  newcomer bouts are 61% of the whole gap even post-fix (market info we lack; arrival regional
  Elo tested FLAT as a feature, t −0.4 — honest negative, consistent with the floor-detector
  finding); skidding favourites (fav on 2+ L streak: our worst slice, acc 47% vs 66% — the
  market forgives quality losses that Elo banked); division movers as underdogs (bias −18pt —
  corroborates the moveDecay backtest's "data points away from a refund"); women's bouts and
  12mo+ layoff dogs milder repeats of the same shape.

## 2026-08-15

- **SHIPPED: /contender-series rebuilt as the CONTENDER SERIES tab — every scheduled card,
  bout by bout, with the full form-first grades.** User ask: a top-nav tab carrying the
  card-breakdown analysis the chat sessions were producing by hand. The nav link renames
  DWCS → Contender Series (both desktop and the mobile scroll row), and the page now leads
  with one section per SCHEDULED card (Week 2 + Week 3 at ship time): each bout renders both
  corners with the current-form grade chip, basics, career-stage chip, runway verdict and the
  PROSPECT line — followed by a cross-card "scheduled class" ranked board (rows now carry a
  week/date tag), with the nine-season cohort evidence sections unchanged below.
  **The load-bearing move is one shared component**: the per-corner markup was extracted to
  `components/ScoutCorner.tsx` (no hooks — renders in the server page and the client band
  alike) and the full read assembly to `dwcsScout.fullScoutRead()` + `buildScoutContext()`,
  with /upcoming's enrich pass rewired through the same functions — the CompareGauntlet
  lesson applied in advance, so the band and the tab CANNOT drift. Context built once per
  render pass (~1MB of CSV behind it), same as the old inline path.
  Verified live: both cards render all 10 corners each, ranked class spans both weeks with
  Clancy 100/A+ on top, /upcoming band identical through the shared component, nav shows
  Contender Series on both breakpoints, zero console errors. Typecheck + all 175 assertions
  pass; golden master byte-identical (display-only end to end).

- **SHIPPED: the DWCS scout band flipped FORM-FIRST — present ability leads, the ceiling
  forecast demoted to one line.** Product decision (user, twice): the board's job is "who is
  this fighter AT the tryout", not "who reaches the top 15 in five years" — and the data
  agrees, since the two jobs are answered by different instruments (the regional rating
  describes the present at 63.9% walk-forward; the fitted pre-UFC score forecasts the ceiling
  at AUC 0.691 and is dominated by age). Week 1 made it concrete: the present-form lens went
  4/4 on decidable bouts while the ceiling model went 3/5 and graded two eventual contract
  winners (Pagliarulo, Kropschot) 9th and 10th of 10. All display-only; golden master passes
  byte-identical.
  **The new hierarchy per corner**: (1) a CURRENT-FORM grade chip — the regional rating placed
  against the measured distribution of ratings fighters carried INTO their UFC debuts
  (`rankingConfig.scoutFormGrade`; the "regional Elo" number and jargon no longer render, the
  rating is just the grade's engine), absence stated as ungraded, never guessed; (2) the
  basics — record, FIN% (still labelled a style read), age, years pro, org, career-stage chip,
  runway verdict; (3) a PROSPECT line — fine-grained grade plus the fitted logistic's own
  top-15 probability (`~7% shot at the top 15`, tilde deliberate).
  **Fine grades (A+…C-) subdivide the fitted score's existing bands** — the A-/B- floors are
  pinned exactly to `gradeA`/`gradeB` and both letters key off the ROUNDED score, so the
  coarse and fine letters can never disagree at a band edge (a real bug caught mid-build:
  grade used the raw score and fineGrade the rounded one, so 69.6 graded B/A-). Both
  invariants are now unit-tested; /contender-series renders the same fine scale so the two
  surfaces can't diverge. Form-grade cuts above the median are deliberately coarse — the
  validated floor-detector result (top three quartiles indistinguishable) means fine
  distinctions up there would be fabricated precision.
  **Verified live, not by inspection**: date-bumped the Week 1 snapshot (restored
  byte-identical), all 10 corners render the new hierarchy, and every displayed probability
  matches an independent hand-derivation of the logit (Wint 7.5%→~7, Hasan 16.6%→~17,
  Kropschot 3.1%→~3). Zero console errors; typecheck + all suites pass, golden master
  unchanged.

---

## 2026-08-12

- **SHIPPED: verified birthdates + the CAREER-STAGE band on /prospects.** The merged ESPN
  file is now the app's birthdate source (`getDobIndex` reads
  `regional_dob_merged.csv`, falling back to the search-only file), and
  /prospects carries the arc the user asked for — the read age alone cannot make:
  `BLUE-CHIP · 24.7 with 19 pro fights — young and already experienced · 4.2 fights/yr`
  against `VETERAN · 39.4 years old, 14.1 years pro — past the cohort's runway · 2 fights/yr`.
  Michael Page arrived at top 1% of all UFC arrivals AND is 39; the board now states both
  instead of letting the résumé hide the runway. Band spread across the live watchlist:
  2 blue-chip, 7 prime-build, 2 late-starter, 7 seasoned, 11 veteran.
  Age resolution is layered by trust: our canonical UFC registry first (vetted, id-joined),
  then the verified ESPN birthdate — which is what covers prospects too new to have a
  registry entry. Career stage renders only when BOTH a birthdate and a pro-debut date are
  confirmed; a missing fact yields no band rather than a guessed one. Verified live (28
  arrival lines, band distribution above, zero console errors); golden master byte-identical,
  tests and build clean.

- **ESPN DOB: second access method, and the real coverage picture.** Enumerating ESPN's
  entire MMA athlete index (`research/regional/enumerateEspnDob.ts`, 38,013 athletes,
  12,473 with a birthdate, 202 errors) as an independent check on the name-search pass.
  `mergeEspnDob.ts` folds them into `data/regional_dob_merged.csv` behind the same gates the
  search pass used — namesake ambiguity dropped rather than guessed (62), career-plausibility
  checked against the known pro-debut date (25 rejected). **Zero conflicts** between the two
  passes on the 7,544 names both found, which is a strong cross-validation of both.
  **The headline correction**: measured against the whole 18k regional pool the union is only
  44.0%, and I initially read that as a disappointing ceiling. It is the wrong denominator —
  most of that pool is grassroots fighters no surface will ever display. Against the
  populations the product actually uses, coverage is excellent:
  | population | DOB coverage |
  |---|---|
  | UFC arrivals (the /prospects "arrived at" line) | **97.1%** (1,325/1,365) |
  | DWCS entrants (the scout band) | **92.4%** (549/594) |
  | full rated regional pool | 43.9% |
  So the age-dependent surfaces are effectively fully covered, and the 56% gap sits entirely
  in fighters we never show. Two independent methods converging at ~44% on the full pool does
  still establish that as ESPN's ceiling — going deeper needs a different source, but nothing
  currently shipped is waiting on it.

- **SHIPPED: "arrived at" — regional standing at UFC debut, on /prospects.** Closes the gap
  the user named: the board should describe prospects *as they are when they come in*, not
  project a five-year ceiling. A settled regional rating stops doing that the moment a
  prospect starts fighting in the UFC (those bouts are in the regional graph), so
  `research/regional/arrivalRegional.ts` snapshots each fighter's rating immediately BEFORE
  their UFC debut — frozen, uncontaminated by what came after. 2,423 regional fighters matched
  to a UFC debut, **1,382 with a usable snapshot** (3+ prior regional bouts); spread p10 1540 /
  median 1595 / p90 1644. Percentile is against **other UFC arrivals**, which is the comparison
  a scout wants and avoids flattering everyone against 18k regional fighters who never get near
  the promotion. Face validity is strong — the top arrivals on record are Patricio Freire
  (1778), Amosov, Mousasi, Prochazka, Michael Page, Barao, Kai Asakura.
  Renders as `Arrived at 1651 regional · top 8% of UFC arrivals · 15 pro bouts first`, joined on
  OUR fighter id (a real id join, no namesake risk). Verified live — Vallejos top 8%, Santos
  top 12%, Hokit top 47%, 25 cards carrying the line, zero console errors; golden master
  byte-identical, tests and build clean.

- **The target was WRONG, and fixing it changed the reading.** Every prospect test in this
  project scored against "reached the current UFC top 15" — a five-year projection nobody
  asked for, and the reason each one came back underpowered (15 held-out positives).
  `research/regional/validateArrivalQuality.ts` re-tests against near-term arrival quality,
  measurable on **all 304 graduates**. Result: the point-in-time regional Elo is a **floor
  detector, not a ceiling detector** — early-UFC win rate by regional band entering the tryout
  runs 48.5% / 45.5% / 47.9% across the top three quartiles and **36.5% in the bottom** one.
  The bottom quartile is clearly worse; the top three are indistinguishable. ρ(PIT Elo, UFC win
  rate) 0.128, with age still slightly stronger (−0.169; AUC 0.592 vs 0.553). So the rating
  usefully says who is NOT ready and says little about who is exceptional — which is exactly
  how the UI now phrases it.

- **POINT-IN-TIME regional Elo built — and it CONFIRMS the leak was the whole result.**
  `research/regional/pitRegional.ts` snapshots each DWCS entrant's regional rating from
  bouts strictly BEFORE their tryout (a pure read off the chronological sweep — the same
  `ratingBefore` discipline as the UFC backtests), writes
  `data/regional_ratings_pit.csv` (614 entrants, 573 with 3+ prior bouts), and re-runs the
  predictive test honestly on the same temporal split:
  | predictor | held-out AUC |
  |---|---|
  | age only | 0.739 |
  | **PIT regional Elo only** | **0.565** |
  | age + PIT Elo | 0.747 |
  Against the leaked settled-rating figure of **0.879**. So essentially the entire
  "regional Elo is a spectacular predictor" result was hindsight: at 0.565 the PIT rating
  is barely above a coin flip, and adds +0.008 over age — nowhere near the +0.02 bar.
  **The honest reading**: the regional rating describes the PRESENT well (63.9% walk-forward
  on regional fights) and forecasts a UFC breakout poorly. Those are different jobs, and the
  scout band only ever does the first. No scored term is proposed; the display use stands.
  `regional_ratings_pit.csv` is kept as the non-leaky artifact any future prospect model must
  use instead of the settled file.

- **DOB harvest complete (7,524 birthdates), PACE REFUTED, and a look-ahead LEAK caught
  before it could ship.** Three results from finishing the ESPN harvest:
  **1. The harvest + its honest limits.** 18,259 names attempted → **7,524 found**, 10,072
  miss, 465 ambiguous (skipped by the never-guess-a-namesake gate), 161 rejected by the
  career-plausibility guard, 37 errors. Quality: 1,689 names overlap our canonical UFC
  birthdates at **91.3% exact** agreement — but the number that matters for an age metric is
  **97.4%**, because of the 147 disagreements, 90 differ only on day/month *within the same
  year* (identical age) and 13 are our own year-precision placeholders; just 44 of 1,689 would
  yield a different age. Coverage is **systematically tiered**, the same hole the regional Elo
  has: top-10% of the rated pool 70.6% found, falling monotonically to 28.1% in the bottom
  quartile. ESPN indexes fighters who have been on televised cards; it does not index the
  grassroots. The career-stage metric can therefore speak confidently about the DWCS pipeline
  and the upper regional tier, and should stay quiet below it.
  **2. Finishing the harvest did NOT move the career-stage verdict** — cohort unchanged at 482,
  because the queue put DWCS names first and had already covered them all within the first 700
  attempts. The binding constraint is **15 held-out positives**, not birthdate coverage; only
  more DWCS seasons (now arriving via the FM results feed) will change it.
  **3. PACE — the one open scored-term candidate — is REFUTED** (`research/regional/explorePace.ts`).
  Its band table looked U-shaped (<1.5/yr 14.8% top-15, 1.5–2.5 6.3%, 2.5–3.5 6.8%, 3.5+ 17.4%),
  but the two winning tails differ by four years of mean age (29.3 vs 25.3) and ρ(pace, age) =
  −0.331 — the U is an age artifact. The decisive test: **controlling for opponent quality,
  pace adds nothing** (age+Elo AUC 0.825 → age+Elo+pace 0.823, ΔAUC −0.002 [−0.048, +0.039]),
  and its fitted coefficient flips negative. Pace was the third reading the script pre-listed:
  a low-level-circuit artifact, not a development-rate signal.
  **4. THE LEAK, caught by disbelieving a good number.** That control test threw off a
  spectacular side result — regional Elo alone predicting top-15 at held-out **AUC 0.879** vs
  age's 0.734 on the same 498-fighter sample. It is invalid. The regional graph contains UFC
  fights and the rating is swept to today, so the predictor already contains the outcome:
  measured, top-15 reachers carry **8.1 post-DWCS UFC bouts** inside their rating vs **2.9**
  for non-reachers. A guardrail comment now sits at the top of `rateRegional.ts`; any
  predictive use requires a point-in-time snapshot (the `pitAdjust.ts` `ratingAsOf`
  discipline). **Display use is unaffected** — describing a fighter's standing today is exactly
  what the settled rating is for, and that is all the scout band does with it.

- **SHIPPED: the CAREER-STAGE metric + verified birthdates — and the pre-registered test says
  it stays DISPLAY-ONLY.** Closes the "a 23-year-old is very different from a 36-year-old with
  the same fight count" gap. `src/lib/careerStage.ts` classifies an arc from three facts —
  chronological age (ESPN), pro-debut date (Fight Matrix profile, 100% coverage), fight count —
  into six bands whose age cuts are the DWCS cohort's MEASURED ones, not invented.
  **The DOB source problem is solved**: `research/regional/fetchEspnDob.ts` harvests ESPN's open
  core API (38k MMA athletes incl. pure regionals) behind three gates — uniqueness (exactly one
  MMA athlete id or `ambiguous`, never guess a namesake), token name-match, and the
  career-plausibility guard (debut age 16–47). Smoke test: 20/20 found, **8/8 exact agreement
  with our canonical UFC birthdates**. It immediately corrected two hand-entered card ages
  (Matt Adams 30→**28**, Jon Kunneman 25→**27**), which moved Adams's pre-UFC score 8→23 —
  birthdates beat media reports.
  **The verdict, per the bar committed in `docs/plans/CAREER_STAGE_PLAN.md` before running**
  (`research/regional/validateCareerStage.ts`, temporal split: fit pre-2022, score 2022+,
  n=191 held-out / 15 positives): age-only AUC **0.738**; **+ debut age +0.000**
  [−0.007, +0.007] — exactly the collinearity predicted in advance (debutAge = age −
  careerYears, so with age in the model it is redundant); **+ pace +0.027** [−0.071, +0.133] —
  beats the +0.02 threshold but the CI spans zero at 15 positives. **Neither clears, so the
  metric never enters a score** and ships as scout-band context, like careerYears.
  **The descriptive table is the real yield** (top-15 rate by band): blue-chip 13.2% (n=38) ·
  raw-prospect 10.0% (n=40) · prime-build 6.1% (n=163) · seasoned 3.1% (n=191) · veteran
  **0.0%** (n=31) · late-starter 15.8% (n=19). Two findings worth carrying: blue-chip and
  raw-prospect share a mean age (23.3 vs 22.9) and differ only on fight count, yet outcomes
  differ 13.2% vs 10.0% — the arc separates fighters age cannot; and *nobody 33+ has reached
  the top 15*, while late-starters (mean age 31.7, turned pro at 29.4) post the highest rate of
  any band on a small sample — plausibly elite athletes converting late with fresh mileage,
  which cuts against a naive "older is worse" reading and is flagged, not smoothed over.
  Verified live on the scout band (Hasan `PRIME BUILD · 25.1, debuted at 21.4 · 2.7 fights/yr`;
  Wint `SEASONED · 30.9, pro since 27.6`), zero console errors, golden master byte-identical,
  build clean. The 18,279-name harvest continues in the background; the metric already works
  for every fighter it has confirmed.

- **SHIPPED: career-stage on the regional read + the runway verdict line — and the honest
  finding that Fight Matrix has NO ages.** The planned "extract DOB from cached profiles"
  upgrade died on verification: profiles carry no birthdate, and the tempting "Combat Age"
  field is FM's experimental wear metric ("dog years" from opposition quality — Joshua Van
  reads 28 against a real age of 24), so treating it as age would be fabrication. What IS
  real: an explicit **Pro Debut Date** on 100% of the 11,466 cached profiles.
  `extractProfileMeta.ts` (zero network) harvests debut/proRecord/fmCombatAge →
  `regional_profile_meta.csv`; `rateRegional.ts` joins it so `careerYears` is a fact rather
  than a first-observed-bout inference (**0** debut-after-observed conflicts across 11,463
  joins — the parser sanity check). Two regex traps caught by verifying against known values
  rather than trusting fill rates: values are wrapped in `<strong>` (first pass read
  Makhachev's debut as empty; a tag-tolerant pattern fixed it and his 2010-08-01 matches his
  first Tsumada bout), and the same for Combat Age (0% → 31.7% filled).
  **The scout band now carries the tell the user asked for**: `REGIONAL ELO 1622 · top 5% ·
  8 bouts traced · 3y pro` plus a verdict line when age (hand-verified snapshot only) and
  percentile are both known — `Elite regional form at 25 — the young-stud profile` (green) vs
  `Elite regional form at 30 — a late surge; the cohort discounts short runways (29+: 5%
  reach the top 15)` (red). The 28/29 cut is the DWCS cohort study's measured band, not an
  invented threshold; the line only renders at ≥85th percentile so it never editorialises
  mediocre form. Verified live (Hasan young-stud, Wint late-surge, Adams still honestly
  unrated), zero console errors; golden master byte-identical; build clean.

- **SHIPPED: the REGIONAL ELO on the /upcoming Contender Series scout band.** The
  cross-promotion rating built from the event-seeded Fight Matrix crawl is now live product:
  each DWCS corner shows `REGIONAL ELO 1622 · top 5% of 18k rated regional fighters · 8 bouts
  traced`, or — equally deliberately — `Not in the cross-promotion graph — no regional Elo.
  Unrated, not zero.` Absence is stated, never guessed around.
  **Canonicalisation finished before shipping** (`canonPromotion` in `rateRegional.ts`): PFL ∪
  "Professional Fighters League" (now 2,230 appearances), ACB→ACA rename folded (1,723), FNG/AMC
  → Fight Nights (327), RCC folded (359), HTML-entity "DW&#39;s Contender Series" decoded.
  Checked before deleting: the suspicious "BYE" promotion is REAL — Berkut Young Eagles, ACA's
  development league — and stays.
  **Pipeline**: `regional_ratings.csv` (18,443 fighters, percentile column) →
  `src/lib/loadRegionalRatings.ts` (no module cache per the ISR lesson; index built once per
  enrich pass, not per corner; 177 ambiguous duplicate names DROPPED — attaching a namesake's
  rating is worse than none) → `ScoutRead.regional` attached in `upcomingEnrich` where the
  name is known → rendered under the pre-UFC rating in the scout band.
  **Validation stands**: walk-forward 63.9% / 0.6407 / ECE 0.095 on 27,783 held-out regional
  bouts, no UFC outcome anywhere in the pipeline. Verified live in the browser (date-bumped
  snapshot, then restored byte-identical): Hasan 1622/top-5%, Wint 1594/top-11%, Adams renders
  the unrated line. Zero console errors; golden master byte-identical; build static.
  **Honest limits shipped with it**: coverage is systematically thinnest for the weakest
  circuits (Adams/Kunneman/Kropschot absent — Ohio Combat League etc. aren't on Fight Matrix),
  so the band never converts absence into a number; the join is display-name-keyed (Fight
  Matrix ids mean nothing to our data); ratings refresh only on a manual re-crawl + re-rate.

- **CORRECTED TARGET, then a second negative: grading promotions inside the PROSPECT pool.
  The regional rating validates; the promotion ladder still can't be improved. No change
  shipped.** The first attempt below scored promotions against graduates' UFC Elo gain, which
  the user correctly rejected as the wrong yardstick — it asks how alumni fared against *UFC*
  competition, a target downstream of UFC matchmaking, style and age at entry, none of which
  is a property of the promotion. `research/dwcs/promotionStrength.ts` re-does the whole
  measurement without any UFC outcome:
  - **Walk-forward validation of the regional rating** (each bout scored from ratings held
    strictly before it, 2,420 held-out regional bouts): **63.5% accuracy, logloss 0.6407,
    ECE 0.071** against a 0.6931 coin flip. The regional Elo is REAL — it predicts regional
    fights about as well as our UFC model predicts UFC fights. Meanwhile the current tier
    ladder alone manages **53.9% / 0.9188** on the same bouts — worse than a coin flip on
    logloss, i.e. it is badly miscalibrated as a predictor of who beats whom.
  - **Pool percentile** (where an org's fighters sit among all 4,986 rated regional fighters)
    and **cross-promotion head-to-head** (ground truth, no model): Bellator 69.4% over 206
    cross-org bouts, PFL 66.5%/182, Shooto 58.8%/131, Cage Warriors 54.5%/55, LFA 46.7%/75,
    CFFC 45.1%/51, Fury FC 29.4%/17. Raw H2H is confounded by opponent mix, so —
  - **Bradley-Terry org strengths fitted on cross-org bouts**, prices the mix out, temporally
    split: fitted **63.2% / 0.6638** vs the **crude ladder's 67.4% / 0.6536** on 242 held-out
    bouts. The hand-made ladder wins again. Cause is structural, not modelling: the median
    cross-promotion bout in our data is from **2010-06-20**, so a fit is trained on the
    Pride/IFL/WEC era and tested on the modern one, and today's developmental orgs (LFA,
    CFFC, Fury FC) are almost entirely on the test side.
  - **The binding constraint, measured:** of the ten fighters on this week's Contender Series
    card, **eight appear zero times** in the regional graph and two appear once. `sherdog_fights.csv`
    holds only the pre-UFC careers of fighters who *reached* the UFC plus their opponents, so a
    CFFC champion who never happened to share a cage with a future UFC fighter is invisible to
    us. Personal strength of schedule for a current prospect is therefore **not computable from
    the data we hold** — that is an acquisition problem (opponent records captured at card time,
    or a live regional results feed), not a scoring one.
  Table committed as `data/promotion_strength.csv` (pool percentile + cross-org record per org).

- **NEGATIVE (superseded target): promotion strength vs graduates' UFC Elo gain.** Prompted by a fair
  user challenge (the pre-UFC model's promotion term is nearly inert: 0.098 logit across the
  whole ladder vs ~0.9 for win rate, so CFFC and a nothing regional score almost alike).
  Built `research/dwcs/regionalElo.ts` — one chronological Elo sweep over the **entire
  pre-UFC fight graph**: 33,740 de-duplicated bouts, 19,734 fighters (2,229 who reached the
  UFC, 17,505 who did not), with cross-promotion movement supplying the linkage that makes
  pools comparable. Headline metric deliberately avoids the selection trap: **field
  strength** = mean settled rating of the NON-graduate participants ("who you actually have
  to beat"), since every subject in the source file is selected on having reached the UFC.
  **Result: ρ(field strength, graduates' settled UFC Elo gain) = 0.083 vs ρ(existing static
  tier multiplier, same) = 0.293** over 57 orgs with 8+ graduates. The measure is worse than
  the hand-made ladder it was meant to replace, so nothing ships.
  **Why it fails, diagnosed rather than shrugged at:** the graph is *ego-centric* — it holds
  only fights involving future UFC fighters, so a promotion's "field" is really "people who
  repeatedly shared a cage with future UFC talent", not that promotion's actual roster. Elo
  is also zero-sum within a pool, so a mean only moves on sparse cross-pool results. The
  output shows both artifacts plainly: the top of the table is small-sample noise (Affliction
  1553 off 18 bouts — a one-off promotion that imported finished stars) and the developmental
  orgs that matter cluster inside **3 Elo points** (LFA 1482.5, Cage Warriors 1481.8, CFFC
  1480.5, Fury FC 1479.4) — i.e. it cannot make the exact CFFC-vs-nothing-regional distinction
  it was built for. Table committed as `data/promotion_strength.csv` for the queued tier review.
  **One finding worth carrying forward:** ONE Championship posts the *highest* field strength
  of any major (1517) while grading the *worst* on graduate outcomes (relFactor 0.9467) — a
  strong field whose graduates still underperform, which sharpens rather than settles the
  over-tiering question in `docs/plans/PROMOTION_TIERS_REVIEW.md`.
  **Also checked and unavailable:** regional TITLE fights, the obvious opponent-quality proxy
  ("four CFFC title fights" vs none), are not recoverable — 119 of 37,085 rows mention "title"
  and nearly all are event names ("Titles and Titans"), not title bouts. Sherdog marks them
  with a belt glyph our scrape never captured.
  New diagnostic `research/dwcs/scoreCard.ts` prints the full per-fighter logit decomposition
  for the committed card — the fastest way to answer "why did this fighter get that grade".

## 2026-08-11

- **NEW SYSTEM: the PRE-UFC RATING — a separate, calibrated scouting model for fighters who have
  never been in the UFC.** Firewalled from Elo in both directions: reads no rating, feeds no
  rating, and a fighter's pre-UFC score is discarded the moment they have UFC results. Powers the
  Contender Series scout board; never the rankings. Golden master byte-identical.
  **Fitted, not hand-tuned** (`research/dwcs/calibratePreUfc.ts`): logistic on the nine-season
  cohort (361 entrants with full features), target = reachedTop15 (the UFC's own board),
  validation **temporal** — fit on pre-2022 entrants, score on 2022+. Shipped weights are in
  `rankingConfig.preUfcRating` with the fit date, held-out AUC, and the full curation table
  beside them.
  **Curation is the story — two of the four candidate inputs were tested and CUT.** Held-out AUC
  by feature set: all-five 0.683 · drop-experience 0.688 · **core-3 (win rate + age + promotion)
  0.691** · record+age 0.690 · age alone 0.674. So: *finish rate* has real univariate signal
  (0.597) but is collinear with win rate — finishers win more — and fits NEGATIVE in every
  multivariate model, adding nothing (0.688 vs 0.691 without it); it also fails on the
  did-they-get-signed target (0.516 alone). *Experience volume* is BELOW random alone (0.444) and
  only turns positive as a suppressor artifact, matching the earlier H1 refutation. Both are
  excluded from the score; **finish rate is still displayed** as a style attribute, explicitly
  labelled as not scored, which is the honest way to honour "use finish rate" when the data says
  it doesn't rank. Final held-out AUC 0.691, Spearman ρ 0.283 vs settled Elo gain — modest by
  construction, and only slightly better than age alone, which the config records as the removal
  condition.
  **A leak caught mid-build**: the gotContract target returned AUC 1.000 with a +87 coefficient —
  `tierMult` is non-zero only for crosswalked fighters, and being crosswalked ≈ having reached the
  roster, so the model was predicting the target from a proxy for itself. Flagged in the script
  output so nobody trusts that row.
  **Train/serve skew caught by hand-verification**: the runtime scorer first resolved promotions
  via the engine's sparse `orgTierMatchers`, where CFFC falls to the 0.35 default — but the
  calibration data tiered it 0.55 from `sherdog_orgs.csv`, so an identical résumé scored
  differently in fit and in production. The scorer now reads the same dictionary. The fix's first
  draft used loose substring matching and promptly resolved **"Road to UFC" to the key "UFC",
  handing a regional tournament the tier-1 multiplier (1.00)** — replaced with an explicit alias
  map. Both traps are now unit tests.
  **Shipped surfaces**: `src/lib/preUfcRating.ts` (scorer + plain-English `explainPreUfc`),
  `dwcsScout.ts` reduced to an adapter, a `SCOUT · PRE-UFC RATING` band per DWCS bout on
  /upcoming (grade, 0–100 score, record/win%/finish%/age/org), and a ranked
  **"this week's class"** board on /contender-series that hides itself outside the season.
  New `scripts/preUfcRating.test.ts` (22 assertions: per-input monotonicity, finish-rate-never-
  scored, missing-data-refused, score bounds, the two org traps) wired into `npm test`.
  Verified against an independent hand-derivation of the logit→score for all ten entrants on
  tonight's card.

- **Prospect-system UI phase: provenance, DWCS-ready /upcoming, the pipeline guide.** Display-only
  end to end; golden master byte-identical.
  **Provenance** — /prospects cards now read `DWCS '23 W · TKO R1 · came in 11-0 from SFH`: the
  record ENTERING the tryout (strictly pre-DWCS, deliberately distinct from the pre-UFC pedigree
  line, which also counts the DWCS bout and later regional fights). `buildDwcsDataset` gained a
  `dwcsMethod` column; the `dwcs_analysis.json` chips map carries `method`/`cameIn`/`feederOrg`.
  **/upcoming is DWCS-READY, not DWCS-populated** — the probe (2026-08-11) found ufcstats.com has
  carried zero Contender Series events EVER (so the cohort dataset stays frozen; no live results
  source exists), and ufc.com/events currently lists no DWCS cards, with old DWCS event pages
  302ing to search. But `parseUpcomingList` doesn't name-filter, so cards flow through the moment
  the UFC schedules a season: `UpcomingEvent.isDwcs` (name/slug regex) → gold tab badge, a tryout
  context strip (the 98/89/18 doorway evidence, linking /contender-series), and **no win-prob
  meters on tryout bouts** — most corners are outside our data, and a ~1500-flat "probability"
  would be fabrication. Verified live with a synthetic DWCS card appended to the snapshot (badge,
  strip, name-only corners all correct; UFC cards unaffected), then restored byte-identical.
  **The pipeline guide** — collapsible 5-stage visual on /prospects (regional circuit → DWCS →
  provisional window → watchlist → ranked 40), where every "predicts / doesn't" annotation is a
  measured backtest result (win rate + youth predict; fight count, climb rate, and the
  pedigree-adjusted sort key are named as refuted), with live numbers from `dwcs_analysis.json`
  and a footer pointing at DWCS_PLAN.md. Divs + inline-SVG chevrons rather than one big SVG
  canvas — the stages must reflow to a vertical stack on mobile, which live text in a fixed
  viewBox can't do. Verified at desktop + mobile widths, zero console errors, build static.

- **NEGATIVE (and clarifying): the debutant shade-floor test — no change ships, the overlay is
  exonerated, and a possible regime shift is flagged.** Follow-up to the re-test below; bar
  pre-registered in `docs/plans/DWCS_PLAN.md` addendum 3. `research/backtest/shadeFloorTest.ts`
  decomposes the two mechanisms the earlier full-vs-pure comparison confounded, on 1,534
  odds-matched bouts: the **context overlay helps on every bucket including 0–2-prior**
  (paired t = −3.47 there; −2.40 / −3.15 on 3–5 / 6+) — the "overlay hurts debutants" hint was
  the SHADE's doing (D−C ΔLL +0.010, t = 1.85 on 0–2, directional). The floor sweep
  {0.25, 0.5, 0.75, 1.0} then split by era: on the choose half (2021–2022-08) the current 0.25
  wins outright, so per pre-registration **`winProbShadeFloor` stays and nothing is confirmed** —
  but the confirm half was MONOTONE toward no shade (0.6610 → 0.6371), meaning pooled data would
  have mis-picked 1.0 from one era's trend. Recorded as a possible regime shift with a re-test
  condition (re-run with 2023+ as the choose half once another year of odds exists) in the config
  comment. The temporal split earned its keep: this is exactly the in-sample trap it exists to
  catch.

- **RESOLVED: the "B.1 pedigree prior is flat" verdict was underpowered — now measured FLAT at
  17× the sample. B.2 stays shelved, with upgraded evidence.** The 2026-07-03 conclusion rested
  on a 61-bout newcomer slice; `research/backtest/newcomerRetest.ts` (verdict rule pre-registered
  in `docs/plans/DWCS_PLAN.md` addendum 2) re-ran the ablation over the FULL BFO span — 1,534
  odds-matched bouts, no card window — reconstructing "full model minus `pedigreeLogit`" per bout
  from `predictFight`'s own decomposition (clamp + provisional shade re-applied; no config
  mutation). On the ≤5-prior verdict slice (n=**1,067**, pedigree live on 826): paired Δlogloss
  t = **0.50** vs the pre-registered t ≤ −2 — the prior does nothing, in either direction
  (3–5 bucket t = −0.96 faintly helpful, 0–2 t = 1.17 faintly harmful; both noise).
  `pedigreeEdgeCoef` stays at 0.5 (harmless, and the original 3–5 motivation still leans its
  way) with a do-not-tune-this-up breadcrumb; **B.2 (a separate pre-UFC Elo sweep) stays shelved,
  now on measurement rather than an underpowered test.**
  **Two incidental findings worth more than the headline:** (1) the newcomer gap RE-LOCALIZED —
  at full-span n the worst bucket vs the market is **0–2 prior fights** (acc −8.5pt, LL +0.078),
  while 3–5 (−5.2pt) is now BETTER than established 6+ (−7.5pt); the 2026-07-03 "3–5 is the worst
  bucket" reading was a 30-card-window artifact. (2) On 0–2 debutants the whole age/style/shade
  overlay slightly HURTS vs pure Elo (LL 0.6688 vs 0.6650, acc 59.8% vs 60.2%) — if there is a
  debutant fix, it is not more overlay; the candidates are the shade floor
  (`elo.winProbShadeFloor`) or nothing. Not pursued here — any change needs its own
  pre-registered gate.

- **REFUTED: sorting /prospects on finalRating instead of raw Elo. Negative result; no change
  shipped.** The strongest untested prospect-ordering lever — `/prospects` sorts on raw `elo`, so
  `pedigreeBonus` (the one bounded term built for thin-UFC-sample fighters, live for exactly this
  ≤5-fight population) never reaches the ordering. Bar pre-registered in `docs/plans/DWCS_PLAN.md`
  (addendum, written before running): ΔAUC ≥ +0.01 at both horizons vs elo@T, 90% CI excluding 0,
  no Spearman degradation — deliberately half the Phase-E magnitude since no mechanism is added.
  Run on the committed harness (`research/prospects/sortKeyBacktest.ts`, production composite
  reconstructed point-in-time via `PitAdjuster.adjustmentParts`, home-division choice matching
  `predictiveRatingAdjustment`): **ranked** (+metrics+SoS+pedigree+untested) ΔAUC **+0.003 /
  −0.001**; **unheld** (untested hold excluded, the P4P variant) **+0.000 / −0.006** — every CI
  spans 0. Not for lack of signal reaching the key: mean |adjustment| ~8.5 Elo and ~80% of both
  cohorts carried a live pedigree seed. Honest nuance: the ranked key consistently IMPROVED the
  internal continuous targets (ρ netElo 0.138→0.197 at T1, 0.092→0.124 at T2), so it is harmless —
  it just adds nothing on the external official-top-15 target the bar keys on, consistent with the
  climb-rate finding that early raw Elo is already the dominant breakthrough signal. Raw Elo stays;
  breadcrumb in `rankingConfig.prospects`; revisit only by re-running the script at a fresh horizon.

- **Contender Series analysis shipped — cohort dataset, committed prospect backtests, DWCS
  closing odds, `/contender-series` page. Zero scoring change: every pre-registered model-change
  candidate FAILED the bar.** Full plan + pre-registered hypotheses in `docs/plans/DWCS_PLAN.md`
  (committed before any backtest ran, per modeling-discipline). All analysis lives in
  `research/dwcs/` + `research/prospects/` behind the firewall; golden master byte-identical
  throughout.
  **The dataset** (`research/dwcs/buildDwcsDataset.ts` → `data/dwcs_bouts.csv` 325 bouts /
  `data/dwcs_fighters.csv` 594 participants, 2017–2025): exact-org match only — the loose
  `/Contender/i` regex in the old `scripts/sherdog/dwcsCohort.ts` (now deleted) admitted 6
  false-positive rows, all wins, which is why its result split read 309/66/9/1; the audited
  split is **303/66/9/1**. Survivorship handled structurally: the ~257 opponents who never
  reached the UFC are in the denominator (record fields only for the ~10% with cached Sherdog
  profiles — measured by `coverageProbe.ts`, never imputed).
  **Headline findings** (all display-insight, none a scoring input):
  - **H4 confirmed, huge**: DWCS finish win → **98%** fought-in-UFC rate; decision win → 89%;
    no win → **18%**. How you win is the doorway.
  - **H2 leans refuted — the 4-0 kid beats the 13-4 vet**: undefeated entrants who graduate hit
    the current top 15 at 14% with +0.9 mean settled Elo gain, vs 7–9% and −5.6 to −10.9 for
    1/2/3+-loss entrants. The user-intuition that seasoned records should carry more signal is
    not what the data says.
  - **H3 supported — age dominates**: single best feature (AUC 0.630); 29+ entrants: 5% top-15,
    −14.1 Elo. H1 refuted (experience count adds nothing beyond win rate, AUC 0.610 → 0.601).
    H5 null re-confirmed (finish-vs-decision gap 1.7 Elo, CIs overlap — matches the 2026-07-03
    0.9-Elo null, now without the regex bug or settled-rating leak).
  **The committed prospect harness** (`research/prospects/harness.ts` + `runProspectBacktest.ts`)
  rebuilds the 2026-08-05 scratchpad method as durable code. Acceptance gate passed: n=112/118
  EXACTLY, raw Elo@T AUC 0.725/0.730 vs recorded 0.716/0.744 (drift consistent with a month of
  data changes), and the refuted climb orderings still lose at both horizons. `metrics.ts` gained
  tie-safe `auc` + `spearman`; `PitAdjuster.ratingAsOf` made public.
  **Phase E — every candidate failed the pre-registered bar** (ΔAUC ≥ +0.02 at both horizons over
  elo@T, 90% CI excluding 0; `research/prospects/phaseEGate.ts`): pre-UFC loss count +0.007/+0.013
  (CIs span 0); undefeated flag +0.000/+0.023 with the coefficient FLIPPING SIGN across horizons;
  DWCS-passage −0.005/+0.014; DWCS-winner ~0; feeder tier/grade (via `promotionBacktest.ts`)
  +0.030/+0.046 — the nearest miss, but the 2023 CI includes 0 and the fits are in-sample.
  Breadcrumb in `rankingConfig.prospects` so none of these get re-proposed from intuition.
  **DWCS closing odds** (`research/bfo/scrapeDwcs.ts` → `data/bfo_dwcs_odds.csv`, a SIBLING of
  `bfo_odds.csv`, never merged): BFO search enumeration + a fighter-name gap pass → 68 priced
  bouts, **2021+ only** — 2017–2020 pages use BFO's legacy format (0 parse, same as the UFC
  crawl's pre-2021 wall) and 2022 is absent from BFO entirely. 40 join the canonical bout list
  (join in `joinDwcsOdds.ts`: token-sorted names catch BFO/Sherdog order flips like Long
  Xiao/Xiao Long, ±7-day tolerance because BFO dated one 2021 card a week off Sherdog — safe on
  an exact name-pair key; every remaining miss is a bout absent from the frozen Sherdog data,
  incl. a misdated Nov-2021 non-DWCS China card). Market read (`oddsAnalysis.ts`, market-only by
  design — DWCS bouts have no Elo): acc 65%, logloss 0.638, mean P(fav) 71.4% (heavier chalk than
  UFC cards' ~66% — tryout matchmaking prices one side). **H6 directional, severely underpowered
  (n=45, 7 positives)**: market P(win) alone AUC 0.594, but ρ(price, settled Elo gain) = **0.51**
  and the favourite-vs-underdog winner split is stark — graduates who won as DWCS favourites: 24%
  top-15, +9.0 Elo; as underdogs: 8%, −22.4. The market price at tryout time carries real signal
  about UFC ceilings; not actionable at this n.
  **UI**: `/contender-series` (offline `exportDwcsAnalysis.ts` → `data/dwcs_analysis.json` →
  null-guarded `loadDwcsAnalysis.ts` → ISR page, the /odds pattern; odds section nullable; n<25
  cells render "insufficient sample") + a `DWCS 'YY R` chip on /prospects cards (chips map in the
  JSON; renders independently of the pre-UFC line so thin-pedigree grads keep it) + `DWCS` nav
  link. Verified live: both JSON-present and JSON-absent paths, chips on exactly the right
  fighters (Hokit '25, Vallejos '23…), zero console errors; build keeps the page static (○, 1d).
  `loadDwcsAnalysis` is deliberately NOT module-cached — a cache pinned the first read for the
  server-process lifetime, which would have made daily ISR revalidation serve a stale analysis
  forever (caught live when a re-export didn't surface).
  **Refresh**: manual — `buildDwcsDataset.ts` → (optionally `scrapeDwcs.ts`) →
  `exportDwcsAnalysis.ts`. The bout list is frozen with the dead Sherdog source (2026+ seasons
  invisible until a new source exists); outcome columns move with the primary data.

---

## 2026-08-10

- **IN-CAGE is now the DEFAULT on both Gauntlet surfaces, and the compare chart got the series
  at all.** The entry below shipped the in-cage series as an opt-in on the PROFILE chart only —
  two misses, both caught by the user seeing Makhachev still decline across a win: (1) the
  compare page's `CompareGauntlet` ("SHARED ELO TRAJECTORY") is a **separate component** that
  never got the fix — the lesson recorded here is to grep for sibling surfaces before calling a
  visual fixed (the two chart components share the point type but no rendering code); (2) the
  user's requirement is that the visible default never renders a win as a decline, which an
  opt-in toggle does not satisfy. Both charts now default to `IN-CAGE` with `TRUE ELO` as the
  opt-in view (explicit product decision, overriding the earlier default-true choice).
  `CompareGauntlet` plots `GauntletPoint.inCageElo` through a single `val()` accessor used by
  lines, nodes, endpoint labels, domain and hover caption so no site can disagree on the mode;
  header relabels to `SHARED IN-CAGE TRAJECTORY`; the hover caption shows `in-cage N (Elo M)`;
  and the idle legend line carries the compare-specific caveat — each in-cage line is offset
  upward by that fighter's own cumulative drift, so the vertical gap between the two lines is
  not the rating gap; the RATING cards above are the comparison to trust. Verified live on
  Makhachev–Garry: Makhachev **16 wins, 0 node drops after a win** (last node rising), Garry
  **9 wins, 0 drops**, toggle round-trips, profile default confirmed in-cage with ref lines
  hidden, zero console errors. Golden master PASSES unchanged; typecheck, lint, all 5 suites
  and build pass.
- **The Gauntlet no longer renders a win as a decline — split legs + an opt-in IN-CAGE series.**
  Follow-up to yesterday's `BEFORE THE BELL` row, which explained the dip in prose but left the
  line itself sloping down across Makhachev's UFC 322 win. Two changes, both display-only:
  1. **The path now routes through each fight's PRE-fight rating**, so the two causes of movement
     are separate strokes: a sloped approach leg across the calendar gap (layoff + any weight
     move) and a **vertical leg at the fight date** for the result, drawn in the result colour.
     A win's delta is always positive, so the result leg can never point down. Verified in the
     running app on Makhachev: **16 of 16 win legs rise, zero exceptions**, and the JDM leg runs
     1643 → 1653 in green.
  2. That alone was **not enough**, and the honest reason is geometry: at ~1 px/Elo his 7-Elo win
     step is smaller than the 15-px node marker, so the step hides under the dot and the node
     still sits below the previous one. The rating genuinely IS lower. So the fix is a second
     **series**, not more styling — a `TRUE ELO | IN-CAGE` toggle on the chart header (same
     opt-in pattern as the /prospects climb-rate view and the FilterBar's Pure Elo toggle).
     `GauntletPoint.inCageElo` is the first plotted fight's pre-fight rating plus nothing but the
     per-fight deltas: drift excluded, so it moves ONLY on results and renders as a staircase —
     flat while idle, one step per fight. Measured on Makhachev: **0 node drops after a win**
     (vs 1 on the true line), last node 39.8 vs previous 46.4 on screen, i.e. rising.
  **Default stays TRUE ELO deliberately** — the in-cage line is not the fighter's rating (it ends
  above the real Elo by exactly the total drift), so making it the default would put the chart in
  open disagreement with the hero's `ELO 1647 / PEAK 1667` cards. Guards that follow from that:
  the division reference lines (`DIV MED`, `DIVISION CHAMP`) are true-Elo values and are dropped
  from the domain, the render AND the legend in in-cage mode — a caught bug, the legend entries
  initially survived and described lines that were no longer drawn; the header relabels to
  `IN-CAGE TRAJECTORY`; and the `BEFORE THE BELL` row swaps its trailing clause from "so the line
  dips despite the +11 win" to "excluded from the in-cage line", since claiming a dip the
  displayed line doesn't have would be exactly the error the row exists to fix.
  Golden master PASSES unchanged; typecheck, lint, all 5 suites and build pass.
- **REFUTED: a champion-specific inactivity exemption ("the UFC spaces champions out"). No change
  shipped; the premise fails on measurement.** New re-runnable diagnostic
  `scripts/diagChampionCadence.ts` (champion identity per bout from `title_fights.csv`'s
  `champion` column, interim bouts dropped, so this is historical rather than the current board).
  **Champions do not fight less often.** 2019+ inter-fight gap entering a title defence: median
  **6.4** mo, mean **7.1**, p90 **11.0** — against **6.0 / 7.6 / 13.1** for every non-title fight.
  Fractionally longer by median, *shorter* by mean and at the tail, and only **2%** of champion
  gaps clear the 18-mo steep elbow vs **4%** for everyone else. The intuition inverts the actual
  finding: it is the **CHALLENGER** who waits (median 6.9, mean 8.7, p90 14.3) — a fighter parked
  waiting for a title shot is the one matchmaking spacing penalises, not the belt-holder.
  **And it costs champions almost nothing today.** Of the 11 current champions, 10 lose ≤6.1 Elo
  to the sweep's final regression (six lose 0.0–4.4). The single material case is Tom Aspinall at
  **−30.5** on a **24.4-month** layoff — which is the genuinely-parked case the two-slope elbow was
  built for (the Jon Jones fix, 2026-07-06), not a scheduling artefact.
  **Even a total exemption reorders nothing.** The champion floor fires in **2 of 11** divisions
  (Aspinall HW, Strickland MW) — inside the health threshold `docs/ALGORITHM.md` sets. Refunding
  Aspinall's full 30.5 still leaves him **4.5** behind Ciryl Gane; Strickland's decay is exactly
  **0.0** (3.1 mo idle) and his 28.6-Elo deficit to Du Plessis is pure in-cage result. Same for
  the champions sitting below #1 on raw finalRating without being floored — Gaethje (idle 1.9 mo,
  decay 0.0, 39.5 behind Oliveira), Dern (decay −1.7, 49.0 behind Zhang) — all reach their
  displayed slot through the **H2H leapfrog**, i.e. wins over the fighters above them, which is
  the mechanism working, not a safety net. A first pass mis-read those as floor rescues by sorting
  on finalRating; only the `CHAMP FLOOR` log line means the floor did the work, and the diagnostic
  now says so in a comment so the next reader doesn't repeat the error.
  Two further reasons it was the wrong shape even if the premise had held: the inactivity
  regression is an **uncertainty** adjustment, not a punishment — a belt does not make a stale
  rating more reliable, and ring rust does not check your title status; and champion identity
  comes from official rank `"C"`, so keying Elo-core decay on it would inject the official board
  into `eloEngine.ts`, the same firewall breach that sank the ranked-opponent move-decay refund
  the day before.
- **Doc correction:** the 2026-07-09 entry below asserts champions "defend ~10–14 mo apart". They
  do not — measured median is **6.4** mo (p90 11.0). The *conclusion* drawn from it (active
  champions never reach the steep elbow) survives and is in fact stronger than claimed; only the
  quoted cadence was wrong.

---

## 2026-08-09

- **REFUTED: refunding the weight-move decay on a division-debut win over a ranked opponent.
  Negative result; no scoring change shipped.** Prompted by a real and correctly-observed
  eyesore — Islam Makhachev, on a 16-fight win streak, beats Jack Della Maddalena at UFC 322 and
  his Elo lands *lower* than before the bout. The trace decomposes it exactly: 1667.3 after
  Moicano → **−8.5** inactivity (9.9-mo layoff, 4.9 mo past the 5-mo grace) → **−15.9** move
  decay (10% of his 159 above the mean) → **+10.6** for the win → 1653.5, net **−13.8**. The win
  itself is unambiguously positive; the drop is charged before the opening bell.
  **Three independent reasons the proposed fix fails.** (1) *Prevalence*: of 828 first-entries
  into a division, 413 were wins and only **15** netted a rating loss — and of the 3 that were
  wins over a ≥1560 opponent, two (GSP 2017, Jon Jones 2023) are dominated by multi-year layoffs
  and stay at −82 / −49 with the decay stripped entirely. Makhachev is the **only** case the gate
  would rescue. (2) *It doesn't even fix the visual*: the measured counterfactual with zero decay
  is **+1.6**, i.e. flat, not the rise the complaint wants. (3) *Firewall + double-count*: a
  "top-15 opponent" gate would inject the official board into `eloEngine.ts`, which by design
  knows nothing about it, and would price opponent quality a second time on top of
  `elo.winQualityGate` (JDM at 1602 is above `winQualityFullElo`, so the win already took full
  credit).
- **New negative-result harness: `research/backtest/moveDecay.ts`.** Settles the knob rather than
  the anecdote: re-runs the **full** Elo sweep at `moveDecayPenalty` ∈ {0, .05, .10, .15, .20}
  (a counterfactual patching only the one fight would measure something else) and scores
  division-debut bouts against the de-vigged BFO close. Result: logloss falls **monotonically as
  the penalty rises** (n=140: .6791 → .6730; strong subset n=15: .7575 → .7078) — the data points
  *away* from a refund. **But the gain is calibration, not information**: refit one temperature
  per arm and they collapse to within **0.004** logloss, with best-T falling **1.37 → 1.03** —
  the no-decay model is badly over-confident and the decay is doing the shrinkage job a
  temperature parameter would do. Underpowered as predicted, and the binding constraint was the
  odds join, not the fight count: the earlier "43 bouts" estimate ignored odds coverage, and the
  actually answerable sample is **15** (resolving the observed effect at t=2 needs n≈36). Every arm is
  far behind the market here (LL .675 vs .565) — division debuts are where the engine is weakest,
  a much larger gap than the ~.03 the ranked+overlay model carries on general bouts. Conclusion
  recorded in `rankingConfig.elo.moveDecayPenalty`: 0.10 stays a fiat value the data can neither
  justify nor refute. Two bugs caught while building it, both by disbelieving the output rather
  than by a failing check: `devig()` takes decimal ODDS and inverts internally (passing implied
  probabilities double-inverted them → market accuracy 0.25, ECE 0.52), and the temperature table
  printed NaN for arms evaluated before the baseline.
- **The Gauntlet now explains the dip — `BEFORE THE BELL` (display fix, zero scoring change).**
  The chart's biggest moves often happen BETWEEN nodes, and nothing said so: a ⚑ MOVED pennant
  marked *that* a fighter changed weight but never that the drop was the move. The info panel now
  carries a row decomposing the pre-bell charge by cause — for Makhachev: `BEFORE THE BELL −24.4
  · ⏸ 9.9-mo layoff −8.5 · ⚑ new weight class −15.9 — charged before the fight, so the line dips
  despite the +11 win`. **The non-obvious part is where the numbers come from.** `FightTrace`
  gained `carryInactivity` / `carryMoveDecay`, written by `prepareForFight()` in the sweep itself,
  so the display *reads the engine's own arithmetic* instead of re-deriving it — a re-derivation
  is free to drift from the engine, a read cannot (same reasoning as `careerSos` reading
  `opponentRating` off the trace). `monthsOut` is measured against the **full** history, not the
  Gauntlet's rated-opponents-only subset, which would overstate the layoff whenever an unrated
  bout sat in between and disagree with the inactivity figure beside it. A guard comment at
  `applyBoundaryDiscount` records that re-enabling `elo.maxFightAgeYears` would need a third carry
  bucket or the row silently under-reports. The row hides below a 1-Elo charge.
  **Verified in the running app, not by inspection**: on Makhachev's profile the row renders the
  numbers above, matching an independent hand-derivation of the inactivity math
  (`0.88^(4.9/12) = 0.9491` → 1658.79 → 1642.91) to 0.1 Elo; the layoff-only node (Moicano,
  −4.3, no weight-move part and no "despite the win" clause) and the hidden case (Moises, 4.4-mo
  gap inside the grace → row absent) both behave correctly; zero console errors. **Golden master
  PASSES unchanged** — the right outcome for a trace-only change. Typecheck, lint, all 5 suites
  and build pass.

---

## 2026-08-05

- **Validation snapshot regenerated → `validation_elo_2026-08-05.txt`** (new reference; CLAUDE.md
  updated). The previous reference, `validation_elo_2026-07-07.txt`, was a month stale — predating
  three backfilled cards, the 2026-08-03 override removal and the dedup fix — and it had a **failing
  assertion baked into it**: `❌ SOME MUST-MATCH NAMES FAILED`, which was the false Shavkat
  Rakhmonov ❌ fixed on 2026-08-03 (he had dropped off the UFC top 15, which can't test name
  resolution). The new snapshot reads `✅ ALL MUST-MATCH NAMES RESOLVED` (Shavkat correctly
  reported as `NOT ON OFFICIAL LIST — skipped`), `✅ FinalRating strictly descending`, **0
  UNMATCHED** names across all 11 divisions, and 8,805 fights vs 8,755 (+50 net: the backfill less
  the 2 de-duplicated bouts — the `3 duplicate-dropped` load line is visible in the header).
  Movement vs the old reference is broad and small, consistent with a month of new results plus
  inactivity decay: 26–28 of ~38 shared names shift in each of LW/WW/BW with 2–3 entries/exits per
  division. The one change verified against a known cause is **Daniil Donchenko WW #15 → #24**,
  matching the dedup measurement exactly. Not every individual move was chased — the golden master
  is the regression guard; this file is committed evidence and a diff target.

- **/prospects: climb rate added as an OPT-IN sort view — default stays raw Elo.** The 2026-08-05
  backtest refuted climb rate as the *default* ordering; it did not say the ordering has no use.
  This ships it as a second lens with the evidence-backed sort still in front: a `Sort:
  Rating | Climb rate` toggle, defaulting to Rating, with a caveat line shown only while the climb
  view is active ("Rating predicts breakthrough better — this view is for spotting fast starters,
  not ranking them"). Same shape as the existing Pure-Elo toggle on the division FilterBar.
  **Client-side, deliberately.** A `?sort=` searchParam would have made /prospects a dynamic route
  and cost its ISR caching, and the ranking pass is far too CPU-heavy to run per request — the
  build output confirms the page stays `○` static with `revalidate` intact. Re-ordering ~100
  pre-computed entries in the browser is free.
  **The non-obvious part is where the slice happens.** `buildProspectWatchlist()` now returns the
  FULL pool per tier (89 prospects / 12 newcomers) instead of pre-slicing to `listLimit`, and the
  client sorts *then* slices. Slicing server-side by Elo first would have pre-filtered on the
  default key and hidden exactly the low-fight-count risers the climb view exists to surface —
  the toggle would have reordered 20 names and shown nothing new. Measured: the rating view has
  **0** fighters with ≤2 UFC fights in its top 20; the climb view has **2**, and surfaces 3 names
  the rating view never shows (Ethyn Ewing n=2, Damian Pinas n=2, Jacobe Smith n=3).
  New `climbShrinkK` (3) in `rankingConfig.prospects` carries the k-vs-convergence tradeoff the
  backtest measured (ρ 0.472 at k=1 → 0.511 at k=5, converging toward raw Elo) so the next reader
  sees why a low k is right for a *view* and wrong for a default. Verified in the browser, not just
  by build: clicking the toggle reorders to exactly the ordering computed offline, `aria-pressed`
  tracks, the caveat shows/hides, it round-trips back to Rating, 32 cards render, zero console
  errors. Golden master passes unchanged; typecheck, lint, all 5 suites and build pass.

- **`/api/chat` no longer ends a turn silently — the stop-reason gap closed, and it was wider than
  first reported.** The SDK bump below flagged the new `model_context_window_exceeded` stop reason
  falling through the route's `break`. Reading the whole block found **three** silent-stop paths,
  not one, and the one actually reachable today was missed in that first pass: **`max_tokens`**.
  At `MAX_TOKENS = 4096` per iteration a long answer simply stopped mid-sentence with nothing to
  distinguish it from a finished reply — `model_context_window_exceeded` (needs 1M tokens) and
  tool-loop exhaustion (8 straight `tool_use` iterations, ending on a trail of tool labels and no
  answer) are the rarer two. Each now sends a plain-prose notice on the `text` channel, which is
  the channel the client appends inline (`error` would have replaced the partial reply instead of
  completing it); `whitespace-pre-wrap` on the assistant bubble renders the `\n\n` separator, and
  the notices avoid markdown because `AnalystDock` renders `{m.content}` as plain text.
  **The load-bearing part is the final `else`, not the enumeration:** an unrecognized stop reason
  now degrades to a visible message plus a `console.warn` rather than silence. Enumerating today's
  reasons alone would let the *next* SDK addition regress this exactly the way this one did.
  **Verified live, not by inspection:** temporarily setting `MAX_TOKENS = 64` and asking for a long
  answer produced a real mid-sentence cut followed by the notice; restoring 4096 and re-running a
  normal tool-using turn (3 tool calls) confirmed no false-positive notice on `end_turn`. The other
  three arms are typecheck- and inspection-verified only — `model_context_window_exceeded` and an
  unknown stop reason can't be provoked from the API, and forcing loop exhaustion would need a
  contrived tool. Typecheck, lint, all 5 suites and build pass.

- **`@anthropic-ai/sdk` 0.110.0 → 0.115.0 — no breaking changes, verified against a live call.**
  The one dependency deliberately deferred in the bump below, since `/api/chat` is a live runtime
  path and a 0.x minor can break. It didn't: all **10 releases** across the range are additive —
  **zero** `BREAKING CHANGE` entries and zero removals (read from the changelog bundled in the
  published tarball, not inferred). Every new feature lands on a surface this app doesn't touch:
  Managed Agents, MCP Tunnels, mid-conversation tool addition/removal blocks, server-side fallback
  credit, `claude-opus-5` as a model constant. Two entries do matter: 0.115.0 fixes a leak — abort
  listeners are now released when requests settle, which is exactly the pattern `/api/chat` uses
  (`AbortController` + `{ signal }` on a long-lived stream) — and 0.114.0 adds the
  `model_context_window_exceeded` stop reason (see the note below).
  **The route needed no migration**, confirmed by reading it rather than assuming: it already uses
  the non-beta `client.messages.stream()`, `output_config: { effort: 'medium' }` (correctly nested,
  not top-level), a single `cache_control` breakpoint on the last system block, and
  `claude-sonnet-5` — a current ID. It carries none of the removed surfaces that 400 on Sonnet 5:
  no assistant prefill, no `budget_tokens`, no `temperature`/`top_p`/`top_k`. It already handles
  `pause_turn` and `refusal`, echoes full `response.content` (thinking blocks included) between
  iterations, and returns all tool results in ONE user message.
  **Verified by live call, not just typecheck** — types alone can't prove a streaming tool loop:
  a real request through `/api/chat` returned HTTP 200 with **3 tool calls** across loop iterations
  (`get_fighter` ×2 → `compare_fighters`), 8 streamed text deltas, a clean `done`, a grounded reply
  citing real engine numbers, and zero server errors. Typecheck, lint, all 5 unit suites, golden
  master and build all pass; `npm audit` stays clean in both scopes.
  **Known gap, not fixed:** the route's `stop_reason` handling breaks on anything outside
  `tool_use`/`pause_turn`/`refusal`, so the new `model_context_window_exceeded` ends the turn
  silently rather than telling the user the conversation outgrew the window. Harmless today (the
  1M window and the capped tool loop make it unreachable in practice) and left alone deliberately —
  worth a branch if the Analyst ever grows long-running sessions.

- **`npm test` now runs the recency-merge regression — and 4 orphaned suites triaged.** The
  dedup fix above shipped with its regression test in `scripts/sherdog/recencyMerge.test.ts`,
  which `npm test` never ran (it was `engine && scoring && display` only) — a guard that executes
  nowhere protects nothing. Audit found **six** `.test.ts` files outside the script, not one, so
  they were triaged rather than bulk-added: `recencyMerge` and `extendCrosswalk` are pure unit
  tests (inline fixtures, no file I/O, no cwd dependence) and are now **in `npm test`**; the other
  four are **deliberately excluded** and moved to a new `npm run test:local`, because they are not
  CI-safe — `parseProfile` / `parseEvent` / `resolveCrosswalk` read `scripts/sherdog/fixtures/*.html`
  with an unguarded `readFileSync`, and that directory is **git-ignored**, so on a fresh checkout
  they would THROW and break the build; `methodMap` reads the git-ignored `data/.sherdog_cache/`
  and hits an early `process.exit(0)` when it finds nothing, i.e. it would pass while testing
  nothing. Both failure modes are worse than leaving them out — one breaks CI, one manufactures
  false confidence. Verified by **negative control**, not just a green run: injecting a failing
  assertion into `recencyMerge.test.ts` makes `npm test` exit 1, and it returns to 0 on restore,
  so the new suites genuinely gate. All 5 CI suites and all 4 local suites pass.

- **Dependencies: `npm audit` clean in BOTH scopes (was 3 high in production).** The audit found
  postcss 8.5.15 exposed to two advisories newer than the 2026-07-07 override
  (GHSA-r28c-9q8g-f849 + GHSA-fxqj-rqcc-2cmp, sourceMappingURL path traversal → arbitrary .map
  disclosure), and sharp 0.34.5 carrying 4 libvips CVEs. The route to the sharp fix was not an
  override: **next@16.2.10 declares `sharp: ^0.34.5`**, so forcing 0.35.x would have violated its
  constraint — but **next@16.3.0 declares `sharp: ^0.35.3`**, the patched line. So the framework
  bump IS the sharp fix. Bumped next + eslint-config-next 16.2.10 → **16.3.0** (sharp 0.34.5 →
  **0.35.3**). The postcss override survives the bump and was raised `^8.5.10` → **`^8.5.25`**:
  16.3.0 still only bundles 8.5.23 (and 16.2.10 pinned an exact 8.4.31, which is why the override
  exists at all). `npm audit fix` then cleared three dev-only transitives via semver-compatible
  patches — undici 7.28.0 → 7.29.0 (via cheerio, the build-time scrapers), js-yaml → 4.3.1 and
  brace-expansion → 5.0.9 (both via eslint tooling); each had an in-range fix, so no `--force` and
  no parent constraint broken. Patch bumps alongside: react/react-dom 19.2.7 → 19.2.8, tailwindcss
  + @tailwindcss/postcss 4.3.2 → 4.3.3, @types/react(-dom).
  **Verified on 16.3.0** — the framework bump is the real risk here, and `AGENTS.md` flags this
  Next as diverging from training data: typecheck, lint, all three unit suites, the recency-merge
  test and the golden master all pass; build emits the same 26 routes with ISR strategies
  unchanged; runtime-checked 10 routes + the dynamic `/fighter/[id]` page and `/api/fighter/[id]`
  (Next 16's awaited-`params` surface) all 200 with correct content, zero server errors, homepage
  renders. **Deliberately NOT bumped** (majors/SDK, each a separate decision with real
  breaking-change risk): typescript 5.9.3 → 7.0.2, eslint 9 → 10, @types/node 20 → 26, and
  @anthropic-ai/sdk 0.110 → 0.115 (a 0.x minor on the live `/api/chat` path).

- **REFUTED: replacing the /prospects raw-Elo sort with climb rate. Negative result, no change
  shipped.** The audit observed that the sort key's attainable ceiling scales with UFC fight
  count — measured max Elo by fights-at-window: **1516 (n=1), 1548 (n=2), 1547 (n=3), 1570 (n=4),
  1575 (n=5)** against a displayed-20th cutoff of ~1538 — so all 19 one-fight fighters in the
  100-strong pool were categorically unreachable on a top-20 page, and `climbPerFight` was
  computed and displayed but never ordered on. The proposed fix was a shrunk climb rate
  ((elo−1500)/(n+k)). **The held-out backtest killed it.** Cohort: fighters inside the window
  with a winning record as of T who fought again after (n=112 at T=2023-08-05, n=118 at
  T=2024-08-05); point-in-time ratings read straight off `FightTrace.ratingAfter` (a pure read,
  no second sweep — same technique as `careerSos`). Raw Elo@T beat climb and shrunk-climb on
  **every** outcome at **both** horizons, including the fully external one — reaching the UFC's
  own official top 15: **AUC 0.716 / 0.744 (raw Elo)** vs 0.645 / 0.619 (climb) vs 0.702 / 0.718
  (shrunk k=3); later win rate ρ 0.137 / 0.233 vs 0.137 / 0.159; net Elo after T ρ 0.137 / 0.091
  vs 0.103 / 0.010. The external target matters because Elo-today is autocorrelated with Elo@T
  and would flatter the incumbent on its own; the UFC's board is not our engine. Shrinkage only
  ever helped by **converging back toward raw Elo** (k=1 → k=5: ρ 0.472 → 0.511), which is what
  (elo−1500)/(n+k) does as k→∞ — the data was asking to go all the way. Conclusion: the
  fight-count ceiling is **not a defect**; it is Elo correctly encoding evidence, since five
  banked wins predict more than one fast start, and climb rate divides away exactly the signal
  that predicts success. Two further gate catches recorded so they aren't re-proposed: (1) the
  originally-sketched "climb + slate quality" composite would have **double-counted** — opponent
  quality is already inside Elo via the win-quality gate; (2) the veteran detector drafted as
  (age ≥ 32 OR pre-UFC ≥ 15 fights) **false-positived Kevin Vallejos** (24, 15 pre-UFC bouts), an
  unambiguous prospect. Caveats: n≈115 per horizon, the win-rate ρ gaps are small (AUC carries
  the result), and fighters who never fought again are excluded, which drops some of the clearest
  failures. The refuted alternative and these numbers are recorded in `rankingConfig.prospects`
  so the next person doesn't re-litigate it from intuition.

- **/prospects split into PROSPECTS + NEW TO THE UFC — a definitional fix, zero new signal.**
  With the ordering vindicated above, the real complaint about Michael Page (39) sitting at #5
  was never "over-rated" — a predictive metric ranks him highly and is right to. It was that he
  is **not in the category**: the `≤5 UFC fights` gate silently covered two populations. Fixed by
  changing *eligibility presentation*, not scoring — one page, two Elo-ordered lists. The rule is
  **age-primary** (runway is the scouting variable): age ≥ `veteranAgeYears` (32) → newcomer;
  age known and below → prospect regardless of pre-UFC volume, which is what rescues Vallejos;
  age unknown (25 of 100 in the pool) falls back to `veteranPreUFCFightsIfAgeUnknown` (20) and
  otherwise **defaults to prospect**, so missing data never silently demotes anyone. Result: 89
  prospects / 12 newcomers, every newcomer 32+ (Page 39, Amosov 32, Belgaroui 34, Alencar 35,
  Musayev 36 …), Vallejos correctly retained as a prospect. Honest note: the unknown-age fallback
  currently fires for **0 fighters** — it is a guard against the ~25% DOB gap (a missing-DOB Page
  would otherwise land in Prospects), not a load-bearing rule. Removal condition in the config:
  collapse back to one list if fewer than ~3 fighters per refresh land in the newcomer tier.
- **/prospects: draws were being dropped from the displayed record.** `${w}-${l}` ignored draws,
  so Chris Padilla rendered "4-0 UFC" while his own card listed `D · MD vs. MarQuel Mederos`
  directly beneath — he is 4-0-1. Four fighters were misreporting (Padilla, Mederos,
  Abdul-Malik, Bellato); now `4-0-1` when a draw exists. The `w > l` eligibility gate is
  unchanged (a draw is not a win).
- **/prospects magic numbers moved into `rankingConfig.prospects`.** `MAX_UFC_FIGHTS = 5`,
  `ACTIVE_WITHIN_MONTHS = 15` and `MIN_PED_FIGHTS = 3` were hardcoded in `prospects.ts`, against
  the project's single-source-of-truth rule. `maxUFCFights` silently duplicated
  `elo.provisionalFights` — and the page copy explicitly claims to track the provisional window,
  so tuning the engine knob would have made the UI a lie. Now config-driven, with a **load-time
  assertion** that the two are equal rather than a comment asking someone to remember. Golden
  master PASSES unchanged (display-only, as it should be); typecheck, lint, all unit tests and
  build pass.

- **Cross-source double-counting closed — the recency patch's bout-identity key was ID-based.**
  Found in an app audit, not by a failing check: two bouts from UFC Fight Night 280
  (2026-06-27) sat in `recent_ufc_fights.csv` **twice**, once from `ufcstats` and once carried
  from the Sherdog era — Donchenko/Berggren and Ofli/Reyes. Both layers that should have caught
  it were keyed wrong for this case:
  (1) `recencyKey(f1, f2, date)` (`buildRecencyPatch.ts`, used by the live
  `buildRecencyFromUfcStats.ts` accumulate-merge) keyed on **ids** — and an off-roster fighter
  carries a different placeholder id per source (`us:feef5f8f5629e5e7` vs
  `sd:Theodor-Berggren-347365`), so one bout produced two keys and both rows survived the merge;
  (2) `loadData.ts`'s duplicate-drop built `primaryPairDates` from the primary CSV and **never
  added accepted patch rows to it**, so it guarded patch-vs-primary but was blind to
  patch-vs-patch — and neither row is in `Fights.csv`. This is the same failure class as the
  2026-06-13 de-dup fix, which only closed the patch-vs-primary half.
  **Measured impact** (removed the 2 rows by hand, re-ran, restored): Donchenko
  1552.9 → **1539.5** (−13.4 Elo), WW **#16 → #24**; Kaan Ofli 1516.3 → **1505.8** (−10.6),
  FW **#31 → #37**; Javier Reyes 1470.4 → **1491.1** (+20.7, was double-charged for the loss,
  unranked either way). Donchenko was also the `/prospects` #6 entry showing "4-0 UFC" when he
  is 3-0, with the same bout listed as both of his last two results. Berggren isn't on the
  roster, so he was counted as two separate phantom ~1500 opponents.
  **Fix:** `recencyKey` now keys on the **normalized name** pair + date (a local `normName`
  mirroring `loadData`'s — accent/suffix tolerant), with all four call sites moved to the name
  columns (`c[1]`/`c[3]`, not `c[0]`/`c[2]`); `loadData`'s map is renamed `acceptedPairDates` and
  **extended with every accepted patch row**, so a second copy is dropped whatever source it came
  from. Names are the only identifier the sources agree on — the same reason the load boundary
  already keyed its duplicate-drop on them. Belt-and-braces by design: the builder collapses
  these at write time, the load guard catches anything already committed.
  **Verified:** with the duplicates still in the committed CSV, the load-boundary fix reproduces
  the hand-deduped run **byte-identically** (only the log counter differs: `1` → `3
  duplicate-dropped`). Golden master re-blessed at asOf 2026-08-05 — diff confined to WW and FW,
  **zero membership changes**. One diff entry needed chasing: Kevin Holland showed a −4.70 score
  drift despite no link to either bout. Cause is display-only and benign — his `elo` (1520.00)
  and `finalRating` (1529.06) are unchanged from the blessed snapshot; Donchenko landing at #24
  pushes the un-beaten in-between count past `headToHead.leapfrogMaxUnbeaten` (4), so the
  anti-vault guard correctly stops lifting Holland over Randy Brown (whom he beat) and his
  displayed score is no longer clamped up to Brown's 69.23 for monotonicity. Same display-curve
  artifact documented for Dern's champion floor on 2026-07-14, not a rating change.
  `recencyMerge.test.ts` gained the regression directly (one bout + two source ids → one key)
  plus suffix/accent cases. Typecheck, all unit tests, lint and build pass.

## 2026-08-03

- **All six title-change division overrides removed — every premise expired.** The refreshed
  official snapshot now lists Makhachev (WW), Yan (BW), Ulberg (LHW), Strickland (MW), Van
  (FLW), and Gaethje (LW) as "C" natively, and three overrides had begun CONTRADICTING the live
  board (JDM pinned WW #1 vs the board's #4; Pereira #1/Ankalaev #2 vs the board's #3/#1).
  Champion audit confirmed all 11 divisions consistent. Measured impact: golden master passes
  identical (zero order/membership changes) — JDM's seed was loss-streak-suppressed under both
  ranks so only his displayed UFC rank corrects (1→4), and the Ankalaev/Pereira seed swap is
  ±0.5 Elo (`officialRankScores` #2 = #3), under the display tolerance. Same maintenance rule
  as the 2026-07-14 Dern/Zhang removal: the official board owns division membership.
- **validate.ts must-match assertion: absent-from-list is now a SKIP, not a failure.** The
  assertion guards name RESOLUTION (official-list name → CSV id); Shavkat Rakhmonov dropped off
  the UFC top 15 (inactivity), which can't test resolution, yet printed a false ❌. A listed
  name that fails to resolve still fails; a name not on the board reports
  "NOT ON OFFICIAL LIST — skipped" and re-arms when the fighter returns.
- **ALGORITHM.md §10 corrected: 11 divisions.** The spec still listed Women's Featherweight,
  deliberately removed 2026-06-25 (commit c655d51); post-removal changelog entries saying
  "12 divisions" were miscounts.
- **Three-week ingest outage diagnosed + healed; three missed cards backfilled.** The weekly
  launchd ingest silently failed every Sunday after Jul 13, for two stacked reasons found in
  `~/Library/Logs/fergrank-weekly-ingest.log`: (1) Jul 19 + Jul 26 — macOS TCC blocked the
  launchd-spawned process from reading `~/Desktop` (`EPERM uv_cwd`); (2) Aug 2 — the repo moved
  `~/Desktop/` → `~/Desktop/AI/` and the plist's hardcoded script path went dead (exit 127).
  Plist path fixed + job reloaded. **TCC resolved later the same day by moving the repo to
  `~/Projects/UFergCRankings`** (plist repointed again) — granting `/bin/bash` Full Disk Access
  proved INSUFFICIENT, reproduced under launchd with FDA in place: bash reads the repo fine but
  node, which does the actual CSV reads, is its own TCC-responsible process and still hits
  `EPERM uv_cwd`. Verified from the new location with a transient launchd job running the real
  ingest script `--dry`: full 8-step plan, zero EPERM. Backfill ran with `--days 25` (the default 8-day
  discovery window would have silently skipped the two older cards — watch this on any catch-up
  run): UFC FN Du Plessis–Usman (Jul 18), UFC FN Ankalaev–Guskov (Jul 25), UFC FN
  Medić–Rodriguez (Aug 1) all ingested; official board refreshed (176/176 names matched);
  golden master re-blessed at asOf 2026-08-03. The push also carried 4 commits stranded local
  since Jul 14 (remote was at `6876e9a`), incl. the CI clock fix and the odds refresh.
- **/upcoming parser: flat-list fallback for ufc.com's removed section anchors.** The weekly
  build wrote 0 bouts for every upcoming card: ufc.com restructured event pages (~Aug 2026),
  dropping the `id="main-card"`/`prelims-card`/`early-prelims` anchors `parseEventCard` sliced
  on — the fight list is now one flat server-rendered section (verified on two live pages;
  corner names/weight classes unchanged, 2 class-text nodes per bout). Fix in
  `fetchUfcCards.ts`: when no anchor is found, parse the whole document as a single unlabeled
  block (`section: ''` → empty CSV column → loader nulls it → `UpcomingClient`'s existing
  flat-list fallback renders; bout ORDER is still authoritative). Snapshot rebuilt: 27 bouts
  across the next 3 cards, 50/54 names resolved; /upcoming verified rendering in the browser
  (event tabs, Gamrot–Salkilld hero + win prob, flat bout list, no console errors). Section
  dividers return automatically if ufc.com restores the anchors — the anchor path is untouched.

## 2026-07-20

- **All-time (career) strength of schedule — new DISPLAY-ONLY stat, zero scoring impact.**
  The app had two schedule numbers, both recency-windowed (`sosElo` → `sosNudge`, and the
  activity-adjusted `scheduleStrength`), so there was no way to read "how hard was this career?"
  as opposed to "how hard is this fighter's form now". New `src/lib/careerSos.ts` +
  `rankingConfig.careerSos`: the mean of every opponent's rating **at the time of that fight**,
  read straight off the existing Elo trace (`FightTrace.opponentRating` = the opponent's pre-fight
  rating) — a pure read, no second sweep and no rating math. Differs from `sosElo` on all three
  axes by design so the two can't restate each other: career-wide (no window), un-weighted (no
  recency half-life), and strictly **fight-time** — deliberately NOT `max(fight-time, current)`,
  which the ranking-side SoS uses; crediting an opponent's later peak is right for rating you
  today but wrong for a résumé stat, which must report what you actually walked into on the night.
  **Reported as a percentile, not a 0–100 curve**, on measured evidence: over the 1,863 fighters
  with 3+ traced fights the career mean compresses to p05 1484 / p50 1503 / p95 1539 / max 1579,
  against the windowed `sosDisplayCurve`'s anchors (p05 1473, p95 1596), so reusing that curve —
  or fitting a new one — would squash every career into one narrow band. Percentile against the
  all-era pool instead (same reasoning and same shape as the grappling ramp). Deliberately **not**
  given a new display curve, so this adds one config group and zero new tunable curves.
  Smell-test on the output: Gaethje 1579 (p100), Chandler 1575, Woodley 1572, Cormier 1568,
  Sonnen 1565 — and the stat earns its keep by diverging from the rating exactly where it should
  (Chandler's p100 career slate against a current Elo of 1467). **Era caveat surfaced, not
  corrected**: ratings cold-start at 1500 and the early UFC had no history to spread the field
  (measured p95−p05 spread 34.5 Elo pre-2001 vs 57.7 for 2019+), so careers median-dated before
  `eraCaveatBeforeYear` (2001) carry a disclosure line — 52 fighters. Verified by independent
  hand-derivation off the raw trace for 5 fighters (mean, top-5, elite faced/beaten, fight count
  all matched to <0.02 Elo); percentile confirmed in-range and monotonic across all 1,863. One
  real bug found and fixed in that pass: the percentile keyed off the unrounded mean while the UI
  showed the 2dp-rounded one, so 12 pairs of fighters with an identical displayed SoS showed
  percentiles 1 apart — both now key off the rounded value. Surfaced on the fighter profile only
  (`components/CareerSchedule.tsx`, blue = schedule per DESIGN_VISION §2.1); the explanatory
  footnote that points at the header's windowed SCHEDULE card is conditional on the fighter
  actually being ranked, since unranked profiles have no such card. **Firewall verified: golden
  master PASSES unchanged (no re-bless), all unit tests and typecheck pass** — the correct
  outcome for a display-only addition, and the reason no held-out metric is claimed here (per
  `modeling-discipline`, this ships as a read-only stat, NOT a scoring mechanism). Removal
  condition recorded in the config: delete it if a career-SoS number is ever wired into
  `finalRating` — the Elo core already banks opponent quality per fight, so scoring it again
  would be a straight double-count.

## 2026-07-15 (CI fix)

- **Golden master made deterministic — frozen `asOf` clock kills the recurring CI baseline rot.**
  CI's golden-master step kept failing on an untouched `main` (runs c4ae3bc 2026-07-15 and several
  on 2026-07-09): the Elo sweep regresses every rating to `new Date()`, so the ranking output is a
  function of (code, data, TODAY) — and as calendar days passed after a bless, near-tied fighters
  decayed at different rates until a pair swapped ranks (reproduced locally: WSW #36/#37
  Dudakova/Martinez flipped by pure clock drift; order must match exactly, so CI hard-failed with
  zero code change). Fix: new `src/lib/clock.ts` `rankingsNow()` — the engines' single notion of
  "today", overridable via `RANKINGS_ASOF=YYYY-MM-DD` (UTC midnight, timezone-stable; unset =
  wall clock, so production is byte-identical). All ranking-path wall-clock reads route through it
  (`eloEngine` final regression + era boundary + cache key, `scoringEngine` ranking pass +
  prediction adjustment + cache key, `crossDivision` P4P recent-form window; remaining
  `new Date()` uses in src/lib are display-only surfaces outside the ranked output).
  `goldenMaster.ts` snapshot format is now `{ asOf, divisions }`: bless stamps today's date,
  compare freezes the clock to the stored `asOf` — output is a pure function of (code, data), so
  the check fails only on real changes (legacy bare-divisions snapshots fall back to wall clock
  with a re-bless warning). Snapshot re-blessed at asOf 2026-07-15; compare passes and re-runs are
  stable. Typecheck + all unit tests pass. The weekly ingest already re-blesses after data
  changes (step 8/8), which stamps a fresh `asOf` weekly — no ingest changes needed.

- **Prediction meters switched to RANKED ratings (the closest model to the closing line).**
  Follow-up to the bake-off below: `research/backtest/last100.ts` (most recent 100/500
  odds-matched bouts, both ≥5 prior UFC fights) showed monotone improvement pure Elo → ranked
  score → +age/style overlay, with **ranked + overlay** the best (n=500: t = −3.83 vs raw-Elo
  predictions on per-bout logloss; LL gap to the de-vigged close +0.0298 vs pure Elo's +0.0561 —
  ~47% of the gap recovered; still significantly behind the market, t = 2.51 — the 100-bout window
  where it nominally beat the close, 73% vs 68% acc, was a lucky stretch: pick-disagreements ran
  11-6 model at n=100 but 71-48 MARKET at n=500). Shipped: `predictiveRating()` in
  `fightPrediction.ts` = current Elo + `predictiveRatingAdjustment()` (new in `scoringEngine.ts` —
  metrics + SoS + pedigree + untested hold in the fighter's home division; official seed excluded,
  matching the backtested composition). All three prediction surfaces route through it: compare's
  `predictMatchup`, `/upcoming`'s headline `prob1`, and the Analyst `compareFighters` tool
  (displayed per-side `elo` stays raw; compare's decomposition label renamed ELO ALONE → RATING
  ALONE). To keep one copy of the formulas, the ranking pass's per-fighter adjustment block was
  extracted as `computeFighterAdjustments()` used by both paths — behavior-identical (golden
  master diff matches clean HEAD's pure clock drift; all unit tests + typecheck pass; verified
  live on /compare + /upcoming, hand-traced Topuria–Oliveira 49.0%→48.0%). `formProb1` and the
  compare fallback still use raw Elo by design. Display-only end to end: nothing feeds Elo or the
  division sort.

## 2026-07-15

- **"Pure Elo closer to the closing line" claim tested — REFUTED; Pure-Elo view toggle added.**
  New research script `research/backtest/rankedVsClose.ts` scores pure Elo vs a point-in-time
  reconstruction of the ranking score (elo + metrics + SoS + pedigree + untested hold, each
  recomputed as of the fight date from pre-fight data only; officialBonus omitted — no historical
  official-rankings snapshots exist) against the de-vigged BFO close. Result, 835 bouts (both ≥3
  prior UFC fights): the ranking layer moves predictions TOWARD the market, not away — full sample
  Δlogloss −0.0067 (paired t = −2.77), acc 59.6%→61.2%, ECE 0.141→0.124; direction consistent in
  every subset (established ≥6: −0.0071, t = −2.26; newcomers 3–5: −0.0063; last-30-cards:
  −0.0039). So the bounded adjustments earn their keep even as predictors. Caveats: officialBonus
  unmeasured (bounded ≤~10 Elo, ranked names only); pedigree empirical grades carry the known mild
  look-ahead. Separately shipped the user-facing **Pure Elo toggle** on the division FilterBar
  (`FilterParams.pureElo` → `pure=1` on /api/rankings): ranks by raw Elo only — adjustments zeroed
  in the output (decomposition agrees with finalRating), H2H leapfrog/champion tiebreaker/champion
  floor skipped (champion hero still pins via RankingTable's "C" filter). View-only: default off
  reproduces the house algorithm byte-identically (verified — golden master diff identical to
  clean HEAD's pure clock drift), and `pureElo` is excluded from the Elo-core cache signature so
  the toggle reuses the default sweep. Typecheck + all unit tests pass.

## 2026-07-14

- **Stale Dern/Zhang WSW division overrides removed — Zhang scored at Strawweight again.** The
  override pair (crown Dern WSW "C", evict Zhang to Women's Flyweight with a hand-made WFW #1
  seed) dated from when ufc.com still stale-listed Zhang as WSW champ after she vacated to move
  up. Verified against the live board (fetched 2026-07-14, byte-identical to the committed
  snapshot): ufc.com now lists **Dern as WSW "C" and Zhang at WSW #1 natively**, so both resolve
  straight from the official snapshot and the override contradicted the documented rule that the
  official board owns division membership. Not a mechanism change — a stale manual override
  deleted (its own comment's premise expired). Measured impact, exactly two divisions: **WSW —
  Zhang enters at #1 (finalRating ~1593, ~27 clear of the field; her 5-fight SW win run over
  Suarez/Yan/Lemos/Joanna is banked Elo and the Shevchenko loss cost little as a big rating
  underdog), Dern floored to #2 (unconditional champion floor, same presentation as Aspinall/
  Strickland), everyone else down one, Carnelossi out at #40; WFW — Zhang (was #5, 0-1 in-division)
  leaves, top-4 unchanged, everyone below up one, Liang Na in at #40.** Dern's displayed score
  +10.2 is the display curve keeping rankScore monotonic around the champion floor, not a rating
  change. If Zhang books a flyweight fight instead, the official board move carries her back
  automatically via the weekly ingest. Golden master re-blessed; typecheck + all unit tests pass.

## 2026-07-10

- **Head-to-head anti-vault cap widened 3→4 (`headToHead.leapfrogMaxUnbeaten`).** Diagnosed off
  a single LHW case: Paulo Costa KO'd Azamat Murzakanov (UFC 327, 2026-04-11) yet sat LHW #9 to
  Murzakanov's #4. The gap is pure Elo — Costa entered at 1521.6 vs Murzakanov's 1574.8 (a 6-0
  UFC finish run over a soft slate, sosElo ~1515), and the KO transferred ~19.4, narrowing the
  ~53-pt lead to ~15 without flipping it. The H2H leapfrog that exists to enforce the in-cage
  result *wanted* to fire but was blocked by the anti-vault guard: lifting Costa to #4 passes 4
  un-beaten in-between fighters (Prochazka/Jacoby/Stirling/Reyes) > the old cap of 3. **Impact
  measured by cold-cache diff across all 12 divisions (the rankings cache doesn't key on config,
  so a two-process run was required): the ONLY edge in the current data on the 4-boundary is
  Costa's** — LHW #9→#4 (five fighters shift down one), every other division byte-identical.
  Hernandez→Allen (would pass ~5 incl. Chimaev) stays blocked. **Honest caveats (this is a
  one-anecdote knob-widen, logged per modeling-discipline):** (1) no held-out/predictive metric
  supports 4 over 3 — the golden-master re-bless proves non-regression, not improvement; (2) the
  jump also vaults Costa over former champ Prochazka (Elo 1560 > Costa's 1540) whom he never
  fought — trading one arguable wrong for another; (3) it permanently loosens the guard for all
  future cards. **Delete-back-to-3 condition** (in the config comment): revert if any future card
  produces a single-win 4-vault over a clearly superior un-fought résumé — handle Costa as a
  manual override instead. Scoring test 5 made cap-relative + a boundary test 5b added ("exactly
  the cap is allowed"); golden master re-blessed; typecheck + all unit tests pass.

## 2026-07-09

- **Inactivity grace widened 3→5mo, paired with the steep-decay elbow pulled 24→18mo.** The grace
  period (`elo.inactivityGraceMonths`) was decaying almost every fighter: measuring the actual
  inter-fight gap distribution off the fight data (`fighter1Name`/`fighter2Name` × `eventDate`,
  numeric-sorted) gave a **modern-era (2023+) median gap of 6.2mo (~1.9 fights/yr)** — only ~9% of
  fights follow a ≤3mo gap, so at grace=3 the model treated the normal ~2×/yr cadence as a layoff.
  Widening to 5mo graces the largest single gap band (3-5mo) so a ~2.4×/yr fighter pays nothing.
  **But grace enters the decay as `gentleMonths = min(gap,elbow) − grace`, so widening it uniformly
  reduces decay for EVERYONE idle — partially undoing the 2026-07-06 two-slope "parked legend" fix**
  (grace=5 alone re-floated Amanda Nunes, 37mo idle/retired, WBW #5→#2; Raphael Assuncao 40mo back
  into the BW top-40; Jon Jones 20mo HW #7→#6). Pulling the elbow (`fullInactivityMonths`) in to
  18mo (~3 missed normal cadences) puts those long layoffs back into the steep 0.65/yr band, so the
  net change lifts only the **recently-active** (Israel Adesanya 3.4mo MW #21→#16, Max Holloway
  4.1mo LW #6→#5) while the parked names stay sunk (Nunes unchanged, Jones #7→#8). The two knobs are
  **coupled — always re-tune them together.** Not a new mechanism (retune of existing knobs); the
  display-only `scheduleStrength` activity dampener + the `⏸ INACTIVE` badge are separate and never
  feed the rating, so no double-count. Re-anchor check via `diagOfficialImpact.ts`: adjacent top-25
  gap held at **median 3.0 / p75 5.7 Elo** with seeds still spanning +6.2→+10 (~2-3 gaps, 5 fighters
  propped ≥3 spots, max +5) — the spread the display curve + official seed are anchored to is
  unchanged, so **no display-curve / `officialBonusScaleElo` re-anchor needed.** Reshuffles every
  division (a broad, mostly small lift as semi-active fighters stop being over-penalized); golden
  master re-blessed, typecheck + all unit tests pass. Caveat logged: validated on premise + impact
  review, NOT a held-out predictive metric — a win-prob backtest is insensitive here (it scores
  bouts where both fighters just fought, i.e. inside grace either way).

- **/upcoming sourced from ufc.com — authoritative bout ORDER + main/prelim/early SECTION split.**
  The upcoming page took its bout order from ufcstats.com (`buildUpcomingFromUfcStats.ts`), which
  lists announced bouts in announcement order and carries no card-section labels. That order
  drifted from the real card as the UFC reshuffled bouts the week of an event (diagnosed on UFC
  329: King Green vs McKinney was our bout #7 but is really main-card #5; Gable Steveson sat at our
  #5 but is a prelim — so a naive "top-5 = main card" rule on the stale data would have been
  wrong), and there was no way to render a main-card/undercard divider. New
  `scripts/ufcstats/fetchUfcCards.ts` parses ufc.com/event pages (server-rendered HTML, no JS/PoW
  gate — same surface as `fetchUfcRankings.ts`) for the correct fight order + the explicit
  `main-card`/`prelims-card`/`early-prelims` sections; `buildUpcomingFromUfcCom.ts` writes
  `upcoming_fights.csv` with a new `section` column (event date from the local hero suffix + year
  from the events-list timestamp, dodging the UTC day-slip; fighter ids resolved by name with a
  suffix-stripped retry for "Rountree Jr." etc.). `loadUpcoming.ts`/`upcomingEnrich.ts` thread
  `section` through; `UpcomingClient.tsx` renders labelled **Main Card / Preliminary Card / Early
  Prelims** dividers (flat-list fallback when a snapshot predates the column). Weekly ingest step 3
  swapped to the new builder; `buildUpcomingFromUfcStats.ts` retired to fallback. Display-only —
  never touches Elo; golden master unaffected. Refreshed the committed snapshot for UFC 329 / the
  two July Fight Nights (35 bouts, 65/70 fighters resolved; the 5 misses are genuine
  debutants/regionals). Typecheck + all unit tests pass.

---

## 2026-07-07

- **Scoring-layer unit tests** (`scripts/scoring.test.ts`, wired into `npm test`). The ranking-layer
  mechanisms built 2026-07-02→06 were guarded only by the golden master, which catches unintended
  change but encodes no intent (a `--update` re-bless can silently bless a bug). Now covered:
  two-slope inactivity regression (continuity at the elbow, steep-past-elbow), untested hold
  (release/taper/linearity), metrics opponent-quality damper, metrics composite invariants
  (confidence dampener, one-sided kd/sub, saturation at `metricsScaleElo`), official-seed
  loss-streak counting, champion tiebreaker + champion floor (including the ABSENCE of contender
  floors), head-to-head leapfrog (stale/split/gap-cap guards, anti-vault with the also-beaten
  exemption, rematch-loss negation + champ-loss exception), and the P4P recent-form tilt. To make
  them testable, the inline formulas were extracted as exported pure helpers
  (`untestedHoldPenalty`, `metricsQualityMultiplier` in `scoringEngine.ts`; `regressForInactivity`,
  `recentFormTilt` exported) — behavior-identical, golden master unchanged.
- **Dead config keys removed** (`top5FloorRank`, `top15FloorRank`,
  `contenderFloorSuppressLossStreak`) — orphaned by the 2026-07-06 contender-floor removal; the
  champion-floor comment now records why they're gone.
- **Odds pipeline made weekly-fresh.** New `research/bfo/refreshRecent.ts` incrementally re-pulls
  recent/upcoming BFO event pages (the bulk cache is fetch-once-forever, which froze PRE-closing
  lines at the recency edge) and merges them into `data/bfo_odds.csv`; `weeklyUpdate.ts` gained two
  non-fatal steps (4/8 refreshRecent, 5/8 exportAnalysis) so `data/odds_analysis.json` and the
  /odds page stay current automatically; the local ingest + CI commit lists now include both odds
  files. First run backfilled June 2026 (Vegas 118/119, Freedom Fights 250, Fight Night 6-27) +
  UFC 329 early lines → 4,198 fights in the export.
- **Dependencies:** `postcss` forced to ≥8.5.10 via npm `overrides` (Next 16.2.10 vendors 8.4.31 —
  GHSA-qx2v-qp2m-jg93; no patched stable Next exists yet) → `npm audit` clean;
  `@anthropic-ai/sdk` 0.109 → 0.110. Build + all tests + golden master verified against the
  overridden postcss.
- **Docs restructure.** CLAUDE.md (629 lines, grown append-only) split: current-state algorithm
  spec → `docs/ALGORITHM.md`, dated history → this file, plan files → `docs/plans/` (with a status
  index), CLAUDE.md rewritten lean. "Restraint when changing the model" rules now live in the
  `~/.claude/skills/modeling-discipline` skill, not CLAUDE.md.

## 2026-07-06

- **Official rankings sourced direct from ufc.com (Octagon demoted to fallback).**
  `scripts/ufcstats/fetchUfcRankings.ts` parses `ufc.com/rankings` (server-rendered HTML, no JS
  hydration, no PoW gate); `buildOfficialRankings.ts` uses it as the primary source and falls back
  to the Octagon API only if the parse comes back empty. Motivation: Octagon lagged ufc.com by
  days/weeks — it kept returning old champions, forcing hand-maintenance via the overrides file.
  The committed-snapshot architecture is unchanged.
- **Contender floors removed — champion floor only.** The post-sort safety floors for UFC top-5
  (≥ #8) and top-15 (≥ #25), and their loss-streak suppression, were first made Elo-respecting
  (never rank lower Elo over higher) which proved them functionally inert, then removed outright.
  Zero ranking change (golden master identical across all 12 divisions). Only the unconditional
  champion floor (`championFloorRank`) remains. The pipeline is now: merit sort → head-to-head
  leapfrog → champion tiebreaker → champion floor. UFC rank's only remaining say is the bounded,
  form-gated `officialBonus` seed. (The old health-check heuristic — "if floors fire for more than
  ~1–2 fighters in a division, the Elo isn't landing" — dates from when contender floors existed;
  on the 2026-06-13 v2 run: BW 0 floors, LW 2, WW 5, down from 5/6/9 under v1. WW ran higher
  because the Makhachev division-override creates two "C" champs there.)
- **Opponent quality = max(fight-time, current) for SoS + untested hold.** An opponent who later
  proved elite now credits the win at their proven level. This also made the earlier "exempt
  title-fight participants from the untested hold" patch unnecessary (the title opponent's quality
  releases the hold at the root), so that exemption was removed.
- **Two-slope inactivity regression.** The single gentle 0.88/yr retention slope let genuinely
  PARKED legends hang onto top slots (Jon Jones was HW #4 on two old finishes with ~20 mo idle).
  Regression is now piecewise — gentle 0.88/yr across the normal-layoff band (grace →
  `fullInactivityMonths` = 24 mo), then a steeper `inactivityRetentionSteep` (0.65/yr) applied ONLY
  to the portion of the gap past the elbow. Active/semi-active fighters (champions defend ~10–14 mo
  apart) never reach the elbow; only the truly shelved fade fast. Effect: Jones's real ~3 yr
  2020→2023 layoff now regresses him harder before the HW run → HW #4→#7 (1582→1561 Elo); Cejudo
  drops out of the BW top-40, Nunes WBW #2→#3, Suarez WSW #1→#4 — every large drop is a genuinely
  inactive name, and champions still lead every division. Golden master re-blessed. Paired
  display: `⏸ INACTIVE` badge for fighters idle ≥18 mo in their division (`getInactivity()` in
  `fighterDisplay.ts`, division-scoped `monthsSinceLastFight`; on `FighterCard` rows,
  `ChampionHero`, profile hero) — badge-only, no forced reorder; placement moves organically via
  the decay.
- **Opponent-quality damper on the metrics composite.** The composite is opponent-blind — gaudy
  strike/grappling differentials over WEAK competition read like elite dominance and inflated
  `finalRating`. `scoringEngine.ts` now scales **positive** `metricsBonus` by a ramp on slate
  quality (`sosElo`): full credit at/above `metricsQualityFullElo` (1520), down to
  `metricsQualityFloor` (0.30) at/below `metricsQualityLowElo` (1460), linear between. Negative
  metrics are untouched — a soft performance counts regardless of who you faced. Diagnosed on an
  LHW audit: Navajo Stirling (5-0 over a ~1475 slate, one win >1500) was earning +15 metrics and
  seating at #3–4; the damper cuts that to ~+7 (a defensible #4) while legit dominators over real
  comp are preserved (Tsarukyan +17.8 vs a 1528 slate, Morales +13.9 vs 1535 — untouched).
  Directionally clean across divisions (weak-slate padders fall: Donchenko WW #10→#12, Salkilld LW
  #7→#8, Jacoby LHW #7→#10; tough-slate résumés rise: Reyes LHW #10→#7, Whittaker MW #16→#14,
  Dumont WBW #10→#6). It removes the *inflation above* a fighter's Elo, not the Elo itself.
  Golden master re-blessed.
- **"Untested" hold — bowling-spare résumé gate.** An undefeated riser who has beaten NOBODY
  ranked shouldn't sit among proven contenders on Elo alone. Like a bowling spare, the pins are
  pending until the next ball counts them: a fighter whose best CAREER win falls below a
  ranked-calibre threshold is held back until they beat someone real, at which point the penalty
  releases entirely and (Elo already banked the win) they jump. `untestedPenalty = −maxPenaltyElo ×
  shortfall × taper`, `shortfall = clamp((thresholdElo − bestWinElo)/rampElo, 0, 1)`, `taper =
  clamp(1 − fights/taperFights, 0, 1)`. Two properties make it surgical: (1) release keys on the
  *career-best* win, so a faded ex-champ's old quality win still exempts them; (2) the fight-count
  taper zeroes the hold by `taperFights` (14) — proven veterans immune by construction. Config
  `untestedHold` = {enabled, thresholdElo 1550, rampElo 70, maxPenaltyElo 25, taperFights 14}.
  LHW audit result: Navajo Stirling (5-0, best win ~1507, no ranked scalp) held #4→#5, now behind
  Azamat Murzakanov (6-1, has a ~1545 win → only lightly held −1.7); same profile drops Salkilld
  LW #7→#9. Zero collateral: blue-chip prospects with real wins (Morales, Umar, Tsarukyan) and all
  established vets untouched; division tails swap untested prospects (Julius Walker, Ivan Erslan)
  for proven vets (Devin Clark, RDA, Cejudo). Ranking-only, never touches Elo. Folded into
  `finalRating`, but P4P subtracts it back out (`crossDivision.ts` `unheldRating = finalRating −
  untestedPenalty`) — P4P is an Elo-pool board and a shallow-division prospect shouldn't be
  double-dinged cross-division. Surfaced in the "why this rank" decomposition as a releasable
  `Untested` part + insight. Golden master re-blessed.
- **Sherdog fully removed from the weekly pipeline.** Step 3 `buildUpcoming` ported to
  `scripts/ufcstats/buildUpcomingFromUfcStats.ts` (parses announced matchups off the upcoming
  cards → `upcoming_fights.csv`); the wrapper's ages step dropped `--fetch` (Wikidata + cache
  only — the Sherdog per-fighter DOB top-up just 403'd).
- **Per-fight metrics (KD/STR/TD/sub) now written + consumed for recency fights.**
  `recent_ufc_fights.csv` gained the 8 metric columns, `buildRecencyFromUfcStats` writes them,
  `loadData.loadRecentPatch` sets `hasMetrics` from strike-column presence (old Sherdog rows
  padded → `hasMetrics:false`), so recency fights now feed the striking/grappling composite
  instead of being metric-blind. Golden master re-blessed; impact is a bounded ranks-14–40 refresh
  for fighters who just fought.
- **Paulo Costa MW→LHW division override removed.** ufc.com now ranks him LHW #8 directly and his
  weightClass data is Light Heavyweight, so he resolves natively from the official snapshot.

## 2026-07-05

- **Rank-history sparkline: built, then CUT.** A standalone divisional-rank-over-time line chart
  was implemented and verified, but removed as visually redundant with the Gauntlet: both are
  Elo-derived career-trajectory lines on the same time x-axis, so their shapes track each other.
  The Gauntlet already IS the career-trajectory chart, and richer. The one thing a rank line adds
  — *relative* position vs *absolute* Elo, so rank can move when the field moves around you — is
  too subtle to justify a second full-width chart, and the app had already removed the standalone
  form-timeline line chart for the same reason. Any future rank view should differentiate (e.g. a
  tiny inline hero sparkline in rank units), not be a second big chart.
- **Weekly ingest moved LOCAL (out of CI).** GitHub-hosted runners' datacenter IPs are blocked by
  Sherdog's anti-bot, so the crawl fatally errored in the Action (run #5). The ingest now runs on
  the maintainer's Mac via a launchd job (`scripts/sherdog/weeklyIngestLocal.sh` +
  `~/Library/LaunchAgents/com.fergrank.weekly-ingest.plist`, Sundays 7am local);
  `weekly-update.yml`'s schedule is disabled (kept for manual dispatch / a future self-hosted
  runner).
- **Recency source moved Sherdog → ufcstats.com.** Sherdog's Cloudflare edge began hard-blocking
  every non-browser client (403 from all IPs, curl + Node alike) — the Sherdog crawl is dead. The
  weekly recency top-up now comes from ufcstats.com (`scripts/ufcstats/`: `fetchUfcStats.ts`
  clears ufcstats's transparent SHA-256 proof-of-work gate, `parseUfcStats.ts` parses the events
  list + per-bout results/metrics, `buildRecencyFromUfcStats.ts` writes `recent_ufc_fights.csv` —
  same schema + accumulate-merge as before, IDs resolved by name). `weeklyUpdate.ts` step 1 runs
  the ufcstats orchestrator (retired the Sherdog fetchEvent → extendCrosswalk → buildRecencyPatch
  trio).
- **Hand-corrections go in `official_rankings_overrides.csv`, NOT the snapshot.** A direct edit
  pinning Ulberg as LHW champ got silently reverted by the next ingest (Octagon still listed the
  old champ). `buildOfficialRankings.ts` now applies `data/official_rankings_overrides.csv`
  (format: division,rank,name; pinning a fighter bumps those below down one) on top of the Octagon
  fetch every run, so a fix survives the weekly refresh.

## 2026-07-04

- **Committed-snapshot architecture for official rankings.** The running app no longer fetches
  Octagon at request time: `fetchOfficialRankings()` reads the committed
  `data/official_rankings.csv`; the live fetch (`fetchLiveOfficialRankings`) survives only as a
  fallback for a fresh checkout, and empty `{}` is the final degrade to pure Elo. The snapshot is
  refreshed by `scripts/buildOfficialRankings.ts` as a weekly-ingest step (ingest commits the CSV
  → redeploy). The feed is now versioned — the git diff on the CSV IS the staleness detector — and
  the build script refuses to overwrite a good snapshot with an empty Octagon response.
- **Win-quality gate (`elo.winQualityGate` = 0.5).** Points GAINED from a win are scaled by the
  opponent's ABSOLUTE Elo: full credit for a ranked-calibre opponent (≥1560), only ~15% for a weak
  one (≤1460). An unbeaten streak over soft competition PLATEAUS near that slate's level instead
  of floating into contention (fixes undefeated-streak inflation — a never-losing fighter's Elo
  otherwise climbs forever). Losses untouched; keyed on the opponent's absolute quality, not the
  gap, so a champ beating other elites keeps full credit. `displayCurve` + `winProbDenominator`
  (140) re-anchored to the resulting spread.
- **Provisional-finish damp (`elo.provisionalFinishDamp` = 0.5).** While provisional, the
  finish-method multiplier is damped toward 1.0 so finish (×1.4) can't compound with the
  provisional boost (×1.5) into a ~2.1× K — a newcomer KO'ing low-rated opponents converges on the
  RESULT, not the method. Closed the "finisher-over-cans out-rates a proven gatekeeper" hole;
  deflated Nazim Sadykhov ~11 Elo. Full finish credit resumes once established.
- **Current-form recency decay redesigned — boundary discount RETIRED (`maxFightAgeYears` →
  `null`).** Recency dominance is now carried entirely by the continuous inactivity regression
  (0.88/yr retention + 3 mo grace), which fades pre-window form a little at every gap along each
  fighter's own timeline. The retired mechanism regressed a fighter's carried-in rating 50% toward
  the mean the first time they fought inside the last 5 yr — which drew a synchronized league-wide
  CLIFF on every veteran's chart (all at the same rolling calendar date, migrating forward each
  year) and unfairly discounted continuously-active fighters. The continuous decay reproduces the
  goal — a 10-yr-old result can't prop up today's rating — without a wall, per-fighter. Rate
  empirically chosen (`scripts/boundaryRedesign.ts`, config "A2"): keeps currently-active tenured
  elites on top while dropping idle vets (Khabib) and NOT floating raw prospects — the middle
  between naive removal (Jones/Usman float) and over-decay (debutants float). The user-facing Era
  filter is still a hard window for the historical lens. Display curve + `winProbDenominator`
  re-anchored; golden master re-blessed.
- **Weight-class move decay charged ONCE per division.** `EloState.divisionsSeen` tracks weights
  already competed in, so the 10%-toward-mean tax hits only the FIRST entry into a division — a
  fighter returning to a proven weight (Holloway/Volkanovski to FW, Nunes to BW, Adesanya to MW)
  pays nothing (inactivity regression already covers the gap).
- **Head-to-head leapfrog anti-vault (`headToHead.leapfrogMaxUnbeaten` = 3).** Beating a
  higher-ranked fighter lifts you above them, but only as a LOCAL reorder — skipped if it would
  vault you past more than 3 *un-beaten* in-between fighters. Stops a single win from jumping a
  whole stack of superior résumés you never fought (Hernandez beat Allen but must not pass
  Chimaev, whose only loss is to the champ) while preserving legit short hops (Topuria over
  Oliveira jumps 2). Fighters you've also beaten don't count against the cap.
- **Gauntlet: TRUE calendar x-axis.** Fixed 7-yr window anchored to today so idleness shows as
  blank space; scrollable left for longer careers; gold ⚑ weight-class-move flags.
- **Distinction decals.** Small coloured badges next to a fighter's name (`lib/distinctions.ts` →
  `components/DistinctionDecals.tsx`, pure/display-only, never touches Elo). Seven kinds,
  pre-sorted by priority: reigning champion (gold "C" disc), former champion (faded gold crown
  outline), title wins (gold belt-with-plate ×N) + title fights (gold ring ×N) from
  `title_fights.csv` via `getTitleRecord()`, undefeated (blue shield, 0 losses + 5+ fights), win
  streak (green flame ×N, ≥3) + finish streak (red bolt ×N, ≥2) from the Elo trace, main events
  (purple ring ×N — 5-round *non-title* headliners, mirrors the Gauntlet's gold/purple halo
  language). Profile hero shows the FULL set; compact surfaces cap at `max={2}` with a `+N`
  overflow chip and drop the redundant champion decal where "C"/★ already shows. Wired: profile,
  division rankings (`FighterCard`/`ChampionHero`, via `attachDistinctions` at both
  `/api/rankings` + the server division page), /p4p (`P4PEntry`), /compare (`FighterHead`),
  /prospects (`ProspectEntry`). Counts read straight from `title_fights.csv`.
- **New validation reference:** `validation_elo_2026-07-04_lhwchamp.txt` (Ulberg = LHW champ after
  Pereira vacated for the HW interim; champions lead LW/WW/BW).

## 2026-07-03

- **Fighter profile reorganized — analytics-dashboard-led.** `AdvancedAnalytics.tsx` renders 3
  stacked cards: Hero → top box (brief personalised one-line "why this rank" from `why.headline` —
  composed from two independently-seeded halves for near-unique output: a form LEAD
  (champ/skid/streak/quality/layoff/steady) + an identity COLOR clause (fighting style, signature
  win = best recent scalp `bestWin` — distinct from `mover` = biggest rating swing —, finish
  tendency, schedule difficulty); each half is a full sentence, data-missing variants are dropped,
  streak-finish counts are streak-scoped; verified 26/26 unique across WW+LW — + ELO/PEAK anchors)
  → Block A: Gauntlet + trend read + strike-ratio panel | fight history (deltas + differential
  strips) → Block B full-width: strength-of-schedule strip on top, then pace split into STRIKING |
  GRAPPLING two-column tables (CAREER vs DIV MED + trend arrow) → Block C: de-emphasized radar +
  durability + finish anatomy ("RADAR REWORK PENDING", dashed/low-opacity until the radar is
  fixed) → "why this rank" decomposition + snapshot below the dashboard. Unranked/no-charted
  fighters get a simpler fallback grid.
- **Grappling proficiency ramp.** Grey `#4a4a52` → blue `#4a9eff` SEQUENTIAL magnitude encoding of
  `RadarAxes.grappling`, ranked as a division percentile (own-division 3+-fight pool) so the
  crowded mid-division spreads while the genuine elite tail honestly stays bunched. Rendered as a
  full-gradient track + needle (`GrappleRamp`/`grappleGradient.ts`) so even one fighter shows the
  whole ramp. On the profile (top of analytics Block B; fallback profiles show it under the radar)
  + /compare (both corners on one track — grappler-vs-striker at a glance). Display-only. PaceRow
  grapple-row tinting deliberately deferred (would clash with the existing red/green/gold
  `standoutOf` colouring).
- **Submission threat added to the metrics composite.** `submissionThreat` (sub attempts/fight,
  one-sided like `knockdownRate`, `submissionsPerFight` = 2 for full credit) closed a
  striker/grappler asymmetry — the composite rewarded knockdown finish threat but not submission
  finish threat. Weights rebalanced 0.40/0.15/0.15/0.15/0.15. Paired with SUB finish multiplier →
  1.4 (KO parity, was 1.35): a submission is as decisive a finish as a KO. Rewards *currently
  active* sub threats (Oliveira passed Tsarukyan for LW #2; Merab up); does NOT retroactively lift
  a fighter whose subs are old/vs weak opponents (their Elo already banked them — won't move a
  Mike Malott whose recent window has ~0 sub activity). Golden master re-blessed.
- **Official seed magnitude re-anchor (`officialBonusScaleElo` 0.4 → 0.1).** The boundary discount
  had compressed the ranked pool (median adjacent top-25 gap ≈3 Elo), so the old +25–40 seeds were
  worth 5–10 spots each — 87 fighters propped ≥3 spots. At 0.1 the seed spans +6.2 to +10 (~2–3
  median gaps): 12 fighters move ≥3 spots, max +5. Consequence at the very top: a champion's belt
  alone (+10 seed + 8-pt tiebreaker band) no longer overrides a clear form gap — e.g. HW Volkov
  can out-rate champ Aspinall; the unconditional champion floor (≤#2) and the pinned "C" hero
  still keep every champ visually on top. If the rating spread is ever recalibrated, re-anchor
  this scale against the gap distribution (`diagOfficialImpact.ts` prints it).
- **Workstream A — empirical promotion grading + prediction prior** (plans:
  `docs/plans/PROMOTION_GRADING_PLAN.md`, `docs/plans/PREUFC_SOS_PLAN.md`; motivation: the
  closing-line backtest showed our accuracy gap vs the market *widens on newcomers* — −9.8 pt in
  the 3–5-fight bucket vs −6.4 pt at 6+, `research/backtest/enhancedVsClose.ts` with a
  fight-experience bucket split):
  1. *Feeder attribution + data-driven grade.* `pedigreeSeed.ts` attributes each fighter to their
     primary feeder promotion (plurality of last 5 pre-UFC fights, not the old `topMult` which
     over-credited one lucky good-org fight) and nudges that org's static tier multiplier by an
     empirical grade — how well its graduates actually did in the UFC (settled Elo gain,
     empirical-Bayes shrunk). Built offline by `scripts/sherdog/gradePromotions.ts` →
     `data/promotion_grades.csv`, loaded via `promotionGrades.ts`. The grade is a
     hierarchy-preserving relative factor (±20%, centred 1.0) — the Elo-gain signal is
     weak/compressed, so it only nudges within-tier, never flattens the tier prior. Signal real
     but modest (ONE Championship graduates underperform → 0.95×; KSW/PFL/LFA slight premiums).
     UFC-tryout orgs (DWCS/Contender Series) excluded from feeder attribution
     (`feederExcludeOrgs`) — DWCS is a one-fight UFC tryout, not a developmental promotion; the
     DWCS win still counts on the record but is never the feeder identity.
  2. *Prediction-side pedigree prior.* The ranking seed only touches `finalRating`, NOT the
     win-prob path the backtest measures, so `fightPrediction.ts` gained a bounded, taper-out
     pedigree logit (`winProbModel.pedigreeEdgeCoef`): (A's tapered pedigree strength − B's) →
     logit, tapering to zero by 6 UFC fights. Lifted the 3–5-fight backtest bucket 63.9% → 65.6%
     accuracy while leaving the 6+ bucket untouched. Display-only; never enters the Elo pool.
- **Cage Warriors mis-tiering fixed.** Sherdog logs it abbreviated ("CW 100 - Cage Warriors 100" /
  "CWFC …"), which failed the `startsWith` matchers and fell to tier4; `buildContext.ts
  classifyOrg` now contains-matches `/cage warriors\b/i` (excluding the amateur academy + the
  unrelated "Cage Wars"), rebuilt from cache → Cage Warriors is tier3, grades 1.03×.
- **DWCS method-aware "showcase" term evaluated + REJECTED.** `scripts/sherdog/dwcsCohort.ts`
  found DWCS finish-winners (+3.9 Elo) barely out-gain decision-winners (+3.0) — a 0.9-Elo gap
  (noise), so HOW you win on DWCS carries no signal; the real win-vs-no-win gap (~11 Elo) is
  already captured via winRate + B.1 schedule. No term built.
- **Workstream B — deeper pre-UFC SoS (B.1 built; B.2 deferred).** `pedigreeSeed.ts` measures WHO
  you beat, not just win count: `collectPreUFCFights` carries `opponentSherdogId` (~100% filled) +
  a subject `sherdogId→ourId` map, so a pre-UFC WIN over an opponent who *themselves reached the
  UFC* adds a bounded SoS term to pedigreeStrength, weighted by that opponent's UFC Elo above the
  mean (`ufcBoundBeaten`/`ufcBoundQuality`; config `useOpponentSos`/`sosWeight`/`sosTermCap`/
  `sosNormConst`). Smell-test passes (Michael Chandler beat 5 future UFC fighters pre-UFC, Kai
  Asakura 3). Surfaced as a prospect scouting read on /prospects ("beat N future UFC fighters
  (incl. …)", via `bestScalpId`). Golden master unchanged (high-SoS fighters are all established →
  tapered out; genuine newcomers didn't reorder) and the win-prob backtest was flat on the 61-bout
  newcomer slice — B.1 is correct and safe but currently low-yield on scoring; its value is the
  display read + future-proofing. B.2 (a separate firewalled pre-UFC Elo sweep) deliberately NOT
  built — with B.1 flat and the backtest underpowered for this signal, high-effort for near-zero
  measurable gain (see `docs/plans/PREUFC_SOS_PLAN.md` §3, which gated B.2 on B.1 delivering).
  Leak note: opponent UFC Elo is the settled present-day rating (mild backtest look-ahead;
  acceptable for the tiny seed).
- **Schedule panel simplified (cut clutter).** The always-visible panel above the PACE grid leads
  with a prominent STRENGTH OF SCHEDULE · MEAN OPPONENT ELO headline (big blue number + step vs
  career); the OUTPUT/ABSORBED-vs-schedule stats, ⓘ explainers, last-5 numbers and per-opponent
  OUT/EXP·ABS/EXP table all live in the fight-by-fight popover. The PACE grid itself is CAREER vs
  DIV MED + a TREND arrow only (no LAST-5 column, no drift magnitude).
- **Prior validation reference:** `validation_elo_2026-07-03_officialseed.txt` (official seed
  form-gated + re-anchored to 0.1; champions lead LW/WW/BW).

## 2026-07-02

- **/upcoming redesigned.** Date-first event tabs, main-event hero + dense prelim rows, last-5
  form pips (gold underline = title fight, via `titleFights.ts` ← `data/title_fights.csv`; shared
  `FormPips` component with a light span timeline — newest-fight year → 5th-fight year — as an
  activity read), win-probability spine, main-event tale-of-the-tape (reach ←
  `fighterPhysical.ts`, activity-adjusted `scheduleStrength`, finish rate; links to /compare);
  per-fighter next-fight attached at the API boundary. Display-only.
- **Schedule-context strip** (`buildScheduleContext` → `ScheduleContextStrip`), above the PACE
  grid: makes the raw Last-5 drift opponent-aware — recent-window mean opp Elo vs career (was it a
  step up?), opponent style mix (striker/grappler, heuristic from each opp's own pace), and an
  opponent-adjusted absorption read (absorbed/15 ÷ what those opponents normally land) in an ⓘ
  popover with a per-fight breakdown. Ratio panel window aligned to the pace grid (Last 5).
  Carries opponent-adjusted OUTPUT and ABSORPTION reads (`landedVsExpected`/`absorbedVsExpected`):
  the fighter's recent landed/absorbed vs what that exact slate normally concedes/lands — the
  SoS-balancer that stops a champion climbing through tougher competition (falling raw volume,
  rising opponent Elo) from reading as "decline". Drives a leading dominance trend-read insight
  that overrides the raw-drift caution. Also on /compare (one strip per fighter) and the /upcoming
  main event (both corners, via `scheduleContext` on `CardFighter`).
- **`scheduleStrength` — activity-adjusted DISPLAY composite.** Alongside pure-quality
  `strengthOfSchedule`: `scheduleStrength = qualityScore × dampener`, `dampener = activityFloor +
  (1−activityFloor)·activity`, `activity = 0.7·recency + 0.3·cadence` (recency from
  `monthsSinceLastFight` past a 12-mo grace; cadence from fights-in-window vs a 2/yr target).
  Shown on the /upcoming tale-of-the-tape: "how good was your schedule, kept honest by whether
  it's current." Never enters `finalRating` — the Elo core already regresses inactive ratings;
  folding activity into `sosNudge` would double-count a layoff. Profile hero shows a prominent
  SCHEDULE rank-card (blue; pure opponent-quality SoS + activity-adjusted `scheduleStrength` as
  the sub-line).
- **Form gate on the official seed (`officialSeedSuppressLossStreak` = 2).** A NON-champion on a
  ≥2 losing streak gets zero seed — the official list is slow to shed fading names, and the cage's
  verdict stands over it. Diagnosed with `scripts/diagOfficialImpact.ts`: before the gate, 50
  seeded fighters on 2+ skids were being propped 3–16 spots (Dariush +16, Font/Vera +15, Covington
  +12); after, the stale-seed count is ~4 — all long-layoff-but-not-losing elites (e.g. Shavkat),
  which the seed exists to protect. Re-run that script after any seed/floor tuning.
- **"Ask the Analyst" phase 1 built** (`docs/plans/AGENT_PLAN.md`), then promoted the same day to
  a site-wide floating dock — chat bubble bottom-right on every page + "Analyst" entry in the
  header nav, mounted in the root layout so chat history survives navigation; page-aware via
  `AnalystContext` — /upcoming sets the selected card, /fighter/[id] sets the fighter (subtitle
  "Talking <name>", fighter-specific suggested questions, and the fighter_id rides the request so
  the agent skips the name lookup). `claude-sonnet-5` starts with zero fight facts and grounds
  every claim via tools over the display path (`src/lib/agent/`). Needs `ANTHROPIC_API_KEY` in
  `.env.local` (graceful 503 without). Web search / odds discourse = phase 2, not built. See
  `data/SOURCES.md` §7.
- **Fighter ages built** (`buildAges.ts`): Wikidata P569 via Sherdog-ID join + guarded alias match
  + Sherdog-profile fill, career-validated. 89% registry / ~96% ranked. Weekly-refreshed; display
  + trend-read only (`fighterAges.ts`). See `data/SOURCES.md` §6.
- **Scorecard bot designed, not built** (`docs/plans/SCORECARD_BOT_PLAN.md`).

## 2026-07-01

- **Advanced analytics band** (`advancedStats.ts`): ONE unified band below the profile grid —
  cautious macro TREND READ (opposition/mileage-aware; UFC tenure = aging proxy, no DOB in the
  primary data), per-fight strike-dominance strips (landed/absorbed per-15 beside each bout in the
  fight-history list — this is where the old form-timeline `timeline` data lives now; the
  standalone form-timeline line chart was RETIRED in favour of the Gauntlet),
  landed:absorbed ratio vs division ranked-pool median, per-15 pace rates, durability, finish
  anatomy. Display-only; ranking-input signals badged. Pace rows highlight significant standouts
  vs DIV MED (`standoutOf` in `AdvancedAnalytics.tsx`): a ratio-based flag colours the CAREER
  value + a `×`/`%↓` badge (gold = elite, green = strength, red = gap) and gives elite strengths a
  row accent bar + tint — e.g. a knockout artist's Knockdowns row pops `8.2×` gold. Later split
  into `advancedStats/` (core.ts + trendRead.ts, barrel index.ts keeps the import path).
- **Durability panel shipped** — the old "no strike-absorption data" blocker was wrong; `STR_1/2`
  covers both corners.
- **/prospects built** — provisional-window (≤5 fights) risers: climb rate, last-2, booked next
  fight, pre-UFC record, age (colour-coded runway).
- **Division depth heatmap** on the homepage — per-division top-40 core-Elo heat strips on one
  global colour scale (`DepthHeatmap`, fed by `/api/dashboard`); hover = fighter, click =
  division.

## 2026-06-14

- **Fighter photos + country flags built.** Build-time media pipeline joins Wikidata (nationality
  → flag, licensed Commons portrait) and UFC.com (standardised photos, name-derived slugs) to the
  registry by `canonical_id`. Display only — attached at the API boundary
  (`src/lib/fighterMedia.ts`), never in the scoring path. Combined ~63% photo / ~65% flag coverage
  (higher for ranked fighters); initials avatar is the fallback. See `data/SOURCES.md` §5.

## 2026-06-13

- **Recency de-dup fix.** Duplicate recency-patch rows were silently double-counting fights in the
  Elo sweep; `loadData.ts` now enforces the patch contract at the load boundary (stale-drop,
  suffix-tolerant duplicate-drop within ±7 days, `sd:`-id name-resolution). See `data/SOURCES.md`
  §4. Snapshots: `validation_elo_2026-06-13.txt` (pre-fix evidence) →
  `validation_elo_2026-06-13_postdedup.txt`.
- **`metricsScaleElo` 40 → 30.** At 40 the metrics composite occasionally swung a fighter ~±28 Elo
  (e.g. King Green) and out-weighed who-beat-whom.
- **Design decisions locked** (full system in `DESIGN_VISION.md`): Oswald display + Geist Sans
  body + Geist Mono numbers; dark grey canvas `#13131a` (not pure black), UFC red `#D20A0A` scarce
  (champ/top-5), champion gold `#d4a843`; semantic stat colours (red striking / blue grappling /
  green accuracy); pure dense rows (not cards), champion hero pinned above, top filter bar (not a
  left rail); trend-vs-UFC chip on every row; mobile responsive from the start. Design thesis: the
  hero stat of the whole app is the delta between our rank and the UFC's official rank. Tone is
  editorial sports authority (ESPN/The Athletic meets a Bloomberg terminal), not fantasy-app
  gamification. Still-open items parked in `DESIGN_VISION.md` §9.
- **v2 floor health check on this run:** BW 0 floors, LW 2, WW 5 — down from 5/6/9 under v1 (WW
  runs higher because the Makhachev division-override creates two "C" champs there). Contender
  floors have since been removed entirely (2026-07-06).

## 2026-06-12

- **v1 additive model validated on real output — and killed.** v1 was an additive sum
  (`WinQuality + FinishBonus + … − Penalties`), built and tuned through six patches (see
  `docs/plans/ALGORITHM_PATCH.md`, now historical). Its win-quality term was an unbounded sum that
  rewarded *volume of recent finishes*, so a 7-1 finisher (Carlos Prates) scored 322 — triple the
  champions — while a division-changing champ (Makhachev) scored 16 and had to be dragged to the
  top by safety floors. `ufc-rankings/validation_baseline_2026-06-12.txt` is the evidence that
  killed the additive model. v2 (Elo core) replaces it; first v2 run:
  `validation_elo_2026-06-12.txt`. A key v1 bug the v2 metrics composite fixes: v1 used sig-strike
  *accuracy %* differential and ignored the `STR` volume columns entirely — a fighter landing
  8-of-10 "beat" one landing 90-of-200; v2 uses landed-strike volume as the headline with accuracy
  as a balancer.

## 2026-06-10

- **ALGORITHM_PATCH v1 written** — six fixes for the additive model (sort/display bug, tuning
  changes). Superseded two days later by the v2 Elo rewrite; retained at
  `docs/plans/ALGORITHM_PATCH.md` as the record of how v1 was tuned and why it was abandoned.
