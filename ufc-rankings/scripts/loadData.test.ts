// Unit tests for the LOAD-BOUNDARY guards in src/lib/loadData.ts.
//
// The golden master guards ranking output; these assert the contracts of the
// pure helpers that repair the roster before anything reads it — the home-division
// rule (one division each, latest fight decides) and the division inference for rows the scrape left divisionless (blank Weight_Class,
// Gender defaulted to "Male"). Regression: Regina Tarin, 2026-09-12.
//
// Run: node_modules/.bin/jiti scripts/loadData.test.ts
import { inferMissingDivision } from '../src/lib/loadData';
import { latestDivision, officialDivisionsById, placeFighter } from '../src/lib/homeDivision';
import type { Fighter, Fight } from '../src/lib/types';

let failures = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) console.log(`  ✓ ${name}`);
  else { failures++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}

const fighter = (id: string, weightClass: string, gender: string): Fighter =>
  ({ fighterId: id, fullName: id, weightClass, gender } as unknown as Fighter);
const bout = (a: string, b: string, weightClass: string, date: string): Fight =>
  ({ fightId: `${a}-${b}-${date}`, fighterId1: a, fighterId2: b, weightClass, eventDate: new Date(date) } as unknown as Fight);

const roster = new Map<string, Fighter>([
  ['tarin', fighter('tarin', '', 'Male')],
  ['kareckaite', fighter('kareckaite', "Women's Flyweight", 'Female')],
  ['edwards', fighter('edwards', '', 'Male')],
  ['lhw', fighter('lhw', 'Light Heavyweight', 'Male')],
  ['vologdin', fighter('vologdin', '', 'Male')],
  ['bw', fighter('bw', 'Bantamweight', 'Male')],
  ['pardoel', fighter('pardoel', '', 'Male')],
  ['hw', fighter('hw', 'Heavyweight', 'Male')],
  ['interim', fighter('interim', '', 'Male')],
  ['nobody', fighter('nobody', '', 'Male')],
  ['placed', fighter('placed', 'Lightweight', 'Male')],
  ['tourney', fighter('tourney', "Ultimate Ultimate '96 Tournament", 'Male')],
]);

console.log('inferMissingDivision');

// The regression: a lone catch-weight women's bout → the opponent's division + Female.
const tarin = inferMissingDivision(roster.get('tarin')!, [bout('tarin', 'kareckaite', 'Catch Weight', '2026-02-28')], roster);
check('catch-weight bout → opponent division', tarin?.weightClass === "Women's Flyweight", JSON.stringify(tarin));
check("gender follows the inferred class (Women's → Female)", tarin?.gender === 'Female');

// Men's catch weight, opponent-side of the pair (fighterId2) → their division, Male.
const edwards = inferMissingDivision(roster.get('edwards')!, [bout('lhw', 'edwards', 'Catch Weight', '2026-05-16')], roster);
check('catch weight as fighter 2 → opponent division', edwards?.weightClass === 'Light Heavyweight' && edwards.gender === 'Male', JSON.stringify(edwards));

// A NAMED bout wins over the catch-weight rule, and the most recent named bout is the one used.
const vologdin = inferMissingDivision(
  roster.get('vologdin')!,
  [bout('vologdin', 'bw', 'Catch Weight', '2026-05-16'), bout('vologdin', 'bw', 'Bantamweight', '2026-08-01')],
  roster,
);
check('own named bout → that division', vologdin?.weightClass === 'Bantamweight', JSON.stringify(vologdin));
const namedFirst = inferMissingDivision(
  roster.get('vologdin')!,
  [bout('vologdin', 'hw', 'Bantamweight', '2020-01-01'), bout('vologdin', 'hw', 'Catch Weight', '2026-08-01')],
  roster,
);
check('an older named bout still beats a newer catch-weight bout', namedFirst?.weightClass === 'Bantamweight', JSON.stringify(namedFirst));

// "Interim Lightweight" normalizes to Lightweight.
const interim = inferMissingDivision(roster.get('interim')!, [bout('interim', 'placed', 'Interim Lightweight', '2024-01-01')], roster);
check('interim prefix stripped', interim?.weightClass === 'Lightweight', JSON.stringify(interim));

// Open weight infers NOTHING — the 1994–99 tournaments had no divisions.
const pardoel = inferMissingDivision(
  roster.get('pardoel')!,
  [bout('pardoel', 'hw', 'Open Weight', '1995-09-08'), bout('hw', 'pardoel', 'Open Weight', '1994-03-11')],
  roster,
);
check('open weight → null (left blank)', pardoel === null, JSON.stringify(pardoel));

// A catch-weight opponent whose own class is not a real division infers nothing.
const junk = inferMissingDivision(roster.get('nobody')!, [bout('nobody', 'tourney', 'Catch Weight', '1996-12-07')], roster);
check('opponent with a non-division class → null', junk === null, JSON.stringify(junk));

// An opponent not on the roster (placeholder id) infers nothing.
const ghost = inferMissingDivision(roster.get('nobody')!, [bout('nobody', 'us:deadbeef', 'Catch Weight', '2026-01-01')], roster);
check('opponent missing from the roster → null', ghost === null, JSON.stringify(ghost));

// A row that already has a class is never touched, even with a contradicting bout.
const untouched = inferMissingDivision(roster.get('placed')!, [bout('placed', 'hw', 'Heavyweight', '2026-01-01')], roster);
check('row with an existing class → null (never overwritten)', untouched === null);

// Undated bouts are ignored; no dated bouts → null.
const undated = inferMissingDivision(roster.get('nobody')!, [{ ...bout('nobody', 'bw', 'Bantamweight', '2026-01-01'), eventDate: null } as Fight], roster);
check('undated bouts ignored → null', undated === null, JSON.stringify(undated));

console.log('home division (one per fighter)');
const NOW = new Date('2027-01-01');
const wcBout = (wc: string, date: string) => bout('x', 'y', wc, date);
// Santos/Pinas, 2026-12: one fight up a division dropped them from both lists.
const mover = [wcBout('Middleweight', '2026-07-11'), wcBout('Light Heavyweight', '2026-12-12'), wcBout('Middleweight', '2026-10-03')];
check('latest fight decides, whatever the row order', latestDivision(mover, NOW) === 'Light Heavyweight');
check('a catch-weight bout is not a move', latestDivision([...mover, wcBout('Catch Weight', '2026-12-20')], NOW) === 'Light Heavyweight');
check('interim title bout counts as the division', latestDivision([wcBout('Interim Lightweight', '2026-12-01')], NOW) === 'Lightweight');
check('bouts outside the recency window move nobody', latestDivision([wcBout('Middleweight', '2017-11-04')], NOW) === null);
check('unlisted fighter → latest division', placeFighter('Middleweight', 'Light Heavyweight', []) === 'Light Heavyweight');
check('no recent bout → CSV class stands', placeFighter('Welterweight', null, []) === 'Welterweight');
check('one UFC listing beats the latest fight', placeFighter('Lightweight', 'Welterweight', ['Lightweight']) === 'Lightweight');
check('two UFC listings → the one they last fought in', placeFighter('Light Heavyweight', 'Heavyweight', ['Heavyweight', 'Light Heavyweight']) === 'Heavyweight');
check('two UFC listings, last fight in neither → best rank', placeFighter('Featherweight', 'Welterweight', ['Featherweight', 'Lightweight']) === 'Featherweight');
const listed = officialDivisionsById({
  Lightweight: [{ rank: '3', name: 'lopes', record: '' }],
  Featherweight: [{ rank: '2', name: 'lopes', record: '' }, { rank: 'C', name: 'champ', record: '' }, { rank: '9', name: 'unknown', record: '' }],
  Bantamweight: [{ rank: '1', name: 'champ', record: '' }],
  'Pound-for-Pound': [{ rank: '1', name: 'champ', record: '' }],
}, (n) => (n === 'unknown' ? null : n));
check('listings come best rank first, champion ahead of #1', listed.get('lopes')?.join() === 'Featherweight,Lightweight' && listed.get('champ')?.join() === 'Featherweight,Bantamweight', JSON.stringify([...listed]));
check('unresolved names are skipped', listed.size === 2);

if (failures) { console.log(`\n${failures} loadData assertion(s) FAILED`); process.exit(1); }
console.log('\nall loadData assertions passed');
