import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Finding = { invariant: string; selector: string; value: number; detail: string };
export type Occurrence = { identity: string; measure: string };
export type Measured = { count: number; worst: number; items?: Occurrence[] };
export type FindingGroup = Measured & { invariant: string; selector: string; details: string[] };
export type KnownFinding = { id: string; route: string; invariant: string; selector: string; at: Record<string, Measured> };

const smallerIsWorse = new Set(['size']);

export const knownFindings = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'sweep-known.json'), 'utf8')) as KnownFinding[];

export function occurrence(finding: Finding): Occurrence {
    if (finding.invariant === 'size') {
        const match = finding.detail.match(/^(.*) is (\d+x\d+)$/);
        if (match) return { identity: match[1], measure: match[2] };
    }
    return { identity: finding.detail, measure: String(finding.value) };
}

function sameOccurrences(expected: Occurrence[], actual: Occurrence[]): boolean {
    const key = (item: Occurrence) => `${item.identity}\0${item.measure}`;
    const left = expected.map(key).sort();
    const right = actual.map(key).sort();
    return left.length === right.length && left.every((item, index) => item === right[index]);
}

export function conflictingIdentities(group: string, items: Occurrence[]): string[] {
    const measures = new Map<string, string[]>();
    for (const item of items) {
        const seen = measures.get(item.identity) ?? [];
        if (!seen.includes(item.measure)) seen.push(item.measure);
        measures.set(item.identity, seen);
    }
    return [...measures.entries()].filter(([, seen]) => seen.length > 1).map(([identity, seen]) => `${group} identity ${identity} carries ${seen.join(' and ')}`);
}

export function groupFindings(findings: Finding[]): FindingGroup[] {
    const groups = new Map<string, FindingGroup>();
    for (const finding of findings) {
        const key = `${finding.invariant} ${finding.selector}`;
        const item = occurrence(finding);
        const group = groups.get(key);
        if (!group) {
            groups.set(key, { invariant: finding.invariant, selector: finding.selector, count: 1, worst: finding.value, items: [item], details: [finding.detail] });
            continue;
        }
        group.count += 1;
        group.worst = smallerIsWorse.has(finding.invariant) ? Math.min(group.worst, finding.value) : Math.max(group.worst, finding.value);
        group.items.push(item);
        group.details.push(finding.detail);
    }
    return [...groups.values()];
}

export function unexplained(route: string, viewport: string, groups: FindingGroup[], known = knownFindings): string[] {
    const forRoute = known.filter(entry => entry.route === route);
    const failures = groups.flatMap(group => {
        const entry = forRoute.find(item => item.invariant === group.invariant && item.selector === group.selector);
        const expected = entry?.at[viewport];
        if (expected && sameOccurrences(expected.items ?? [], group.items)) return [];
        const recorded = expected ? `, known ${entry!.id} expects ${expected.count} worst ${expected.worst}` : '';
        const changed = group.items.map(item => `${item.identity} = ${item.measure}`).join('\n  ');
        return [`${group.invariant} ${group.selector}: ${group.count} found, worst ${group.worst}${recorded}\n  ${changed}`];
    });
    const gone = forRoute.filter(entry => entry.at[viewport] && !groups.some(group => group.invariant === entry.invariant && group.selector === entry.selector));
    return [...failures, ...gone.map(entry => `known ${entry.id} ${entry.invariant} ${entry.selector} is no longer found at ${viewport}`)];
}
