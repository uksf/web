import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const request = /onClick=\{[^}]*\b(refetch|invalidateQueries|retry|onRetry\w*|reconnect|onReconnect|reload|refresh)\b/;
const allowed = [
    'src/app/pages/ops-servers/npcs-page.tsx: onClick={onRetry',
    'src/app/pages/ops-servers/server-log.tsx: onClick={stream.retry',
    'src/app/shell/update-banner.tsx: onClick={() => window.location.reload',
    'src/app/states.tsx: onClick={() => window.location.reload'
];

function plainRetryButtons(source: string): string[] {
    return source.split('<button').slice(1).map(part => part.split('</button>')[0]).flatMap(part => part.match(request)?.[0] ?? []);
}

test('the guard sees a plain button wired to a refetch', () => {
    expect(plainRetryButtons('<button type="button" onClick={() => void query.refetch()}>Retry</button>')).toHaveLength(1);
    expect(plainRetryButtons('<RetryButton onRetry={() => query.refetch()}>Retry</RetryButton>')).toEqual([]);
});

test('no plain button calls a refetch, retry, reconnect or reload directly', () => {
    const files = readdirSync('src/app', { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.tsx')).map(name => join('src/app', name).replaceAll('\\', '/'));
    expect(files.length).toBeGreaterThan(50);
    expect(files.flatMap(file => plainRetryButtons(readFileSync(file, 'utf8')).map(found => `${file}: ${found}`)).sort()).toEqual(allowed);
});
