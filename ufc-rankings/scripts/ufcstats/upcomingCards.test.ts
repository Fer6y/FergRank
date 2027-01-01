// Unit tests for the ufc.com upcoming-card pipeline's pure pieces:
//   • parseEventCard — the section-anchor slicing (bare ids, Drupal-suffixed
//     ids, and the no-anchor flat fallback), fight order, weight classes;
//   • crossGenderMismatch — the builder's roster-gender sanity guard, which must
//     stay silent on a divisionless row (its Gender is the scrape default).
// Regression for both: Regina Tarin / Noche UFC, 2026-09-12.
//
// Run: node_modules/.bin/jiti scripts/ufcstats/upcomingCards.test.ts
// (Not named *fetchUfcCards* on purpose — that module's CLI branch keys on the
// script path and would try to hit the network.)
import { parseEventCard } from './fetchUfcCards';
import { crossGenderMismatch } from './upcomingResolve';
import type { Fighter } from '../../src/lib/types';

let failures = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) console.log(`  ✓ ${name}`);
  else { failures++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}

// ufc.com emits the class label twice per bout (desktop + mobile node); the
// parser indexes those in lockstep with the corner names, so mirror that.
const bout = (red: string, blue: string, wc: string) =>
  `<div class="c-listing-fight__class-text">${wc} Bout</div><div class="c-listing-fight__class-text">${wc} Bout</div>` +
  `<div class="c-listing-fight__corner-name--red"><a href="/athlete/x">${red}</a></div>` +
  `<div class="c-listing-fight__corner-name--blue">${blue}</div>`;
const head = '<h1>Noche UFC</h1><div class="c-hero__headline-suffix">Sat, Sep 12 / 8:00 PM CDT</div>';
// Decoys that appear on the live page BEFORE the section containers: nav links
// to the anchors, the how-to-watch tab (`main-card-id`), and a Drupal settings
// blob carrying the bare id as a JSON string.
const decoys =
  '<a class="anchors-bar__link" href="#main-card--2">Main Card</a><a href="#prelims-card--2">Prelims</a>' +
  '<div id="main-card-id">Start Times</div><script>{"settings":{"classes":"main-card","id":"main-card"}}</script>';

function summarize(html: string) {
  const c = parseEventCard(html);
  return c.bouts.map((b) => `${b.section || '-'}:${b.fighter1Name}/${b.fighter2Name}/${b.weightClass}`).join(' ');
}

console.log('parseEventCard');
const expected = 'main:A/B/Lightweight main:C/D/Welterweight prelim:E/F/Featherweight early:JJ Aldrich/Regina Tarin/Women\'s Flyweight';

const bare = head + `<div id="main-card">${bout('A', 'B', 'Lightweight')}${bout('C', 'D', 'Welterweight')}</div>` +
  `<div id="prelims-card">${bout('E', 'F', 'Featherweight')}</div>` +
  `<div id="early-prelims">${bout('JJ Aldrich', 'Regina Tarin', "Women's Flyweight")}</div>`;
check('bare anchors → sections + order + classes', summarize(bare) === expected, summarize(bare));

const suffixed = head + decoys +
  `<div  id="main-card--2" class="main-card">${bout('A', 'B', 'Lightweight')}${bout('C', 'D', 'Welterweight')}</div>` +
  `<div  id="prelims-card--2" class="fight-card-prelims">${bout('E', 'F', 'Featherweight')}</div>` +
  `<div  id="early-prelims--2" class="fight-card-prelims-early">${bout('JJ Aldrich', 'Regina Tarin', "Women's Flyweight")}</div>`;
check('Drupal-suffixed anchors (id="main-card--2") → same sections', summarize(suffixed) === expected, summarize(suffixed));

const flat = head + decoys.replace(/href="#[a-z-]+"/g, 'href="#"') + bout('A', 'B', 'Lightweight') + bout('E', 'F', 'Featherweight');
check('no anchors → unlabeled flat list, order kept', summarize(flat) === '-:A/B/Lightweight -:E/F/Featherweight', summarize(flat));

const partial = head + `<div id="main-card--3">${bout('A', 'B', 'Lightweight')}</div><div id="prelims-card--3">${bout('E', 'F', 'Featherweight')}</div>`;
check('missing early-prelims section is simply absent', summarize(partial) === 'main:A/B/Lightweight prelim:E/F/Featherweight', summarize(partial));

const parsed = parseEventCard(suffixed);
check('title + date suffix parsed', parsed.title === 'Noche UFC' && parsed.dateSuffix === 'Sat, Sep 12 / 8:00 PM CDT', `${parsed.title} | ${parsed.dateSuffix}`);

console.log('crossGenderMismatch');
const f = (weightClass: string, gender: string): Fighter =>
  ({ fighterId: 'x', fullName: 'x', weightClass, gender } as unknown as Fighter);
check("Female roster fighter on a women's bout → no mismatch", !crossGenderMismatch(f("Women's Flyweight", 'Female'), "Women's Flyweight"));
check("Male roster fighter on a women's bout → mismatch", crossGenderMismatch(f('Flyweight', 'Male'), "Women's Flyweight"));
check("Female roster fighter on a men's bout → mismatch", crossGenderMismatch(f("Women's Strawweight", 'Female'), 'Flyweight'));
check('divisionless row: the default "Male" is NOT evidence → no mismatch (the Tarin case)', !crossGenderMismatch(f('', 'Male'), "Women's Flyweight"));
check('blank gender → no mismatch', !crossGenderMismatch(f('Lightweight', ''), "Women's Flyweight"));
check('unknown fighter → no mismatch', !crossGenderMismatch(undefined, "Women's Flyweight"));

if (failures) { console.log(`\n${failures} upcoming-card assertion(s) FAILED`); process.exit(1); }
console.log('\nall upcoming-card assertions passed');
