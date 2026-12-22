import { test, expect, type Tab } from './core-tab';

type Open = (before?: (tab: Tab) => Promise<void>) => Promise<Tab>;

async function pair(open: Open, token: string, id: string) {
    const first = await open();
    await first.signIn('in', 'login', ['a@example.com', 'secret', true], token, id);
    const second = await open();
    await second.start('boot', 'refresh');
    await second.load(token, token, id);
    await second.done('boot');
    expect(await second.state()).toMatchObject({ account: id, tab: token, persistent: 'true', local: token });
    return { first, second };
}

async function answer(tab: Tab, name: string, replies: [string, unknown][]): Promise<void> {
    await expect.poll(async () => {
        for (const [path, body] of replies) await tab.page.evaluate(([p, b]) => (window as unknown as { tab: { reply: (path: string, body: unknown, status: number) => boolean } }).tab.reply(p, b, 200), [path, body] as const);
        return tab.page.evaluate(n => (window as unknown as { tab: { result: (name: string) => string } }).tab.result(n), name);
    }, { message: `${name} settles` }).not.toBe('pending');
}

const signedOut = { account: null, tab: null, local: null, pending: [] };

test('4: a refresh held across another tab logging out is not written and ends signed out', async ({ open }) => {
    const { first, second } = await pair(open, 'x', 'user-x');
    await second.start('held', 'refresh');
    expect(await first.logout()).toBeNull();
    await answer(second, 'held', [['/auth/refresh', { token: 'x2' }], ['/accounts', { id: 'user-x', membershipState: 2 }]]);
    await expect.poll(() => second.state()).toMatchObject(signedOut);
    expect(await first.state()).toMatchObject(signedOut);
});

const held = [
    { name: 'impersonation start', method: 'impersonate', args: ['user-2'], from: 'admin', path: '/auth/impersonate?', to: 'viewed', id: 'user-2' },
    { name: 'impersonation stop', method: 'stopImpersonating', args: [], from: 'viewed', path: '/auth/impersonate/stop', to: 'admin', id: 'admin-1' }
] as const;

for (const change of held) {
    test(`5: an ${change.name} held across another tab logging out is not written and ends signed out`, async ({ open }) => {
        const { first, second } = await pair(open, change.from, 'someone');
        await second.start('held', change.method, ...change.args);
        expect(await first.logout()).toBeNull();
        await answer(second, 'held', [[change.path, { token: change.to }], ['/auth/refresh', { token: change.to }], ['/accounts', { id: change.id, membershipState: 2 }]]);
        await expect.poll(() => second.state()).toMatchObject(signedOut);
        expect((await second.state()).published).not.toContain(change.id);
    });
}

test('6: a late write landing after the removal is undone by the tab that wrote it', async ({ open }) => {
    const tab = await open();
    await tab.signIn('in', 'login', ['a@example.com', 'secret', true], 'x', 'user-x');
    await tab.start('late', 'refresh');
    await tab.load('x', 'x2', 'user-x');
    await tab.done('late');
    expect((await tab.state()).local).toBe('x2');
    await tab.removal('x');
    expect(await tab.state()).toMatchObject(signedOut);
});

test('7: a late write undo leaves another tab’s newer sign-in untouched', async ({ open }) => {
    const tab = await open();
    await tab.signIn('in', 'login', ['a@example.com', 'secret', true], 'x', 'user-x');
    await tab.start('late', 'refresh');
    await tab.load('x', 'x2', 'user-x');
    await tab.done('late');
    const other = await open();
    await other.seed('y');
    await expect.poll(async () => (await tab.state()).tab).toBe('y');
    await tab.removal('x');
    expect(await tab.state()).toMatchObject({ tab: 'y', local: 'y', pending: [] });
});

test('8: a bootstrap 401 removes the token it sent and the next boot sends nothing', async ({ open }) => {
    const tab = await open(page => page.seed('x'));
    await tab.start('boot', 'refresh');
    await tab.reply('/auth/refresh', { error: 'expired', statusCode: 401 }, 401, 'x');
    await tab.done('boot');
    expect(await tab.state()).toMatchObject(signedOut);
    const fresh = await open();
    await fresh.start('boot', 'refresh');
    await fresh.done('boot');
    expect(await fresh.state()).toMatchObject(signedOut);
});

test('8: a bootstrap 401 leaves a different localStorage token alone', async ({ open }) => {
    const tab = await open(page => page.seed('x'));
    await tab.start('boot', 'refresh');
    await expect.poll(async () => (await tab.state()).pending).toEqual(['/auth/refresh Bearer x']);
    await tab.seed('y');
    await tab.reply('/auth/refresh', { error: 'expired', statusCode: 401 }, 401, 'x');
    await tab.done('boot');
    expect(await tab.state()).toMatchObject({ account: null, local: 'y' });
});

test('9: a held bootstrap never publishes the old account after another tab signs in', async ({ open }) => {
    const fresh = await open(page => page.seed('x'));
    await fresh.start('boot', 'refresh');
    await expect.poll(async () => (await fresh.state()).pending).toEqual(['/auth/refresh Bearer x']);
    const other = await open();
    await other.signIn('in', 'login', ['y@example.com', 'secret', true], 'y', 'user-y');
    await fresh.reply('/auth/refresh', { token: 'x2' }, 200, 'x');
    await fresh.reply('/accounts', { id: 'user-x', membershipState: 2 }, 200, 'x2');
    await fresh.load('y', 'y', 'user-y');
    await fresh.done('boot');
    expect(await fresh.state()).toMatchObject({ account: 'user-y', tab: 'y', local: 'y', published: ['user-y'], pending: [] });
});

test('10: two remembered tabs refreshing at once keep one write and the other adopts it', async ({ open }) => {
    const { first, second } = await pair(open, 'x', 'user-x');
    await first.start('a', 'refresh');
    await second.start('b', 'refresh');
    await first.load('x', 'a2', 'user-x');
    await first.done('a');
    await second.reply('/auth/refresh', { token: 'b2' }, 200, 'x');
    await second.reply('/accounts', { id: 'user-x', membershipState: 2 }, 200, 'b2');
    await second.load('a2', 'b3', 'user-x');
    await second.done('b');
    expect(await second.state()).toMatchObject({ account: 'user-x', tab: 'b3', local: 'b3', pending: [] });
    await expect.poll(async () => (await first.state()).tab).toBe('b3');
});
