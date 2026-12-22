import { expect, test } from '@playwright/test';
import { groupFindings, unexplained, type Finding, type KnownFinding, type Occurrence } from './sweep-known';

const viewport = '1440x900';

function size(identity: string, measure: string): Finding {
    const [width, height] = measure.split('x').map(Number);
    return { invariant: 'size', selector: 'div.erow', value: height, detail: `${identity} is ${measure}` };
}

function knownSize(items: Occurrence[]): KnownFinding[] {
    return [{ id: 'k007', route: '/admin/backups', invariant: 'size', selector: 'div.erow', at: { [viewport]: { count: items.length, worst: 20, items } } }];
}

function verdict(findings: Finding[], known: KnownFinding[], route = '/admin/backups') {
    return unexplained(route, viewport, groupFindings(findings), known);
}

const backupItems = Array.from({ length: 6 }, (_, index) => ({ identity: `div.erow "Backup ${index}"`, measure: '536x20' }));
const backupFindings = backupItems.map(item => size(item.identity, item.measure));

test('width-only collapse fails the sweep verdict', () => {
    const findings = backupFindings.map((finding, index) => index === 0 ? size(backupItems[0].identity, '0x20') : finding);
    const failures = verdict(findings, knownSize(backupItems));
    expect(failures.join('\n'), 'a row collapsing from 536x20 to 0x20 must not match k007').toContain('div.erow "Backup 0" = 0x20');
});

test('a replacement row at the same size fails the sweep verdict', () => {
    const findings = backupFindings.map((finding, index) => index === 0 ? size('div.erow "Other backup"', '536x20') : finding);
    const failures = verdict(findings, knownSize(backupItems));
    expect(failures.join('\n'), 'replacing Backup 0 with a different row must not match k007').toContain('div.erow "Other backup" = 536x20');
});

test('changed duplicate keys at the same count fail the sweep verdict', () => {
    const selector = 'Encountered two children with the same key, `%s`. Keys should be unique so that ';
    const items = Array.from({ length: 8 }, (_, index) => ({ identity: `Encountered two children with the same key, \`l${index}\`.`, measure: '0' }));
    const known: KnownFinding[] = [{ id: 'k047', route: '/profile', invariant: 'console', selector, at: { [viewport]: { count: 8, worst: 0, items } } }];
    const findings = Array.from({ length: 8 }, (_, index) => ({ invariant: 'console', selector, value: 0, detail: `Encountered two children with the same key, \`other-${index}\`.` }));
    const failures = verdict(findings, known, '/profile');
    expect(failures.join('\n'), 'eight different duplicate-key messages must not match k047').toContain('other-0');
});

test('unchanged known entries pass the sweep verdict', () => {
    expect(verdict(backupFindings, knownSize(backupItems)), 'unchanged backup rows must pass').toEqual([]);
    const selector = 'Encountered two children with the same key, `%s`. Keys should be unique so that ';
    const items = Array.from({ length: 8 }, (_, index) => ({ identity: `Encountered two children with the same key, \`l${index}\`.`, measure: '0' }));
    const known: KnownFinding[] = [{ id: 'k047', route: '/profile', invariant: 'console', selector, at: { [viewport]: { count: 8, worst: 0, items } } }];
    const findings = items.map(item => ({ invariant: 'console', selector, value: 0, detail: item.identity }));
    expect(verdict(findings, known, '/profile'), 'unchanged duplicate keys must pass').toEqual([]);
});
