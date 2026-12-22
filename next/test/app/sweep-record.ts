import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { conflictingIdentities, type FindingGroup, type KnownFinding } from './sweep-known';

type Recorded = { route: string; viewport: string; groups: FindingGroup[] };

const [folder, knownPath] = process.argv.slice(2);
if (!folder || !knownPath) throw new Error('usage: bun test/app/sweep-record.ts <record folder> <sweep-known.json>');

const names = readdirSync(folder).filter(name => name.endsWith('.json')).sort();
if (!names.length) throw new Error(`no recorded sweep in ${folder}; run the sweep with SWEEP_RECORD=${folder} first`);
const entries = new Map<string, KnownFinding>();
for (const name of names) {
    const { route, viewport, groups } = JSON.parse(readFileSync(join(folder, name), 'utf8')) as Recorded;
    for (const { invariant, selector, count, worst, items } of groups) {
        const key = `${route}|${invariant}|${selector}`;
        const entry = entries.get(key) ?? { id: '', route, invariant, selector, at: {} };
        entry.at[viewport] = { count, worst, items };
        entries.set(key, entry);
    }
}
const sorted = [...entries.values()].sort((a, b) => a.route.localeCompare(b.route) || a.invariant.localeCompare(b.invariant) || a.selector.localeCompare(b.selector));
sorted.forEach((entry, index) => { entry.id = `k${String(index + 1).padStart(3, '0')}`; });
const conflicts = sorted.flatMap(entry => Object.entries(entry.at).flatMap(([viewport, measured]) => conflictingIdentities(`${entry.route} ${entry.invariant} ${entry.selector} at ${viewport}`, measured.items ?? [])));
if (conflicts.length) throw new Error(conflicts.join('\n'));
writeFileSync(knownPath, `[\n${sorted.map(entry => JSON.stringify(entry)).join(',\n')}\n]\n`);
const counts = new Map<string, number>();
for (const { invariant } of sorted) counts.set(invariant, (counts.get(invariant) ?? 0) + 1);
console.log(`${names.length} route and viewport records, ${sorted.length} known findings: ${[...counts].map(([invariant, count]) => `${invariant} ${count}`).join(', ')}`);
