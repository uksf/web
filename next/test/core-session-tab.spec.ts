import { test, expect } from './core-tab';

const inputs = [
    { name: 'password', method: 'login', args: (remember: boolean) => ['a@example.com', 'secret', remember] },
    { name: 'passkey', method: 'loginWithPasskey', args: (remember: boolean) => [{ flowId: 'flow', credential: { id: 'key' } }, remember] },
    { name: 'reset', method: 'resetPassword', args: (remember: boolean) => ['code', 'a@example.com', 'secret', remember] }
] as const;

for (const input of inputs) {
    test(`1: a remembered ${input.name} sign-in writes the tab and localStorage, a temporary one only the tab`, async ({ open }) => {
        const remembered = await open();
        await remembered.signIn('in', input.method, [...input.args(true)], 'kept', 'user-a');
        expect(await remembered.state()).toMatchObject({ account: 'user-a', tab: 'kept', persistent: 'true', local: 'kept' });
        const temporary = await open();
        await temporary.signIn('in', input.method, [...input.args(false)], 'own', 'user-b');
        expect(await temporary.state()).toMatchObject({ account: 'user-b', tab: 'own', persistent: 'false', local: 'kept' });
    });
}

test('1: signup always remembers', async ({ open }) => {
    const tab = await open();
    await tab.signIn('in', 'signup', [{ email: 'a@example.com' }], 'created', 'user-a');
    expect(await tab.state()).toMatchObject({ account: 'user-a', tab: 'created', persistent: 'true', local: 'created' });
});

test('2: a fresh tab boots from the localStorage token, and with it empty sends nothing', async ({ open }) => {
    const remembered = await open(tab => tab.seed('shared'));
    await remembered.start('boot', 'refresh');
    await remembered.load('shared', 'shared-2', 'user-a');
    await remembered.done('boot');
    expect(await remembered.state()).toMatchObject({ account: 'user-a', tab: 'shared-2', persistent: 'true', local: 'shared-2' });
    await remembered.seed(null);
    const empty = await open();
    await empty.start('boot', 'refresh');
    await empty.done('boot');
    expect(await empty.state()).toMatchObject({ account: null, tab: null, local: null, pending: [] });
});

test('3: a remembered logout empties localStorage synchronously and a fresh tab then sends no bearer', async ({ open }) => {
    const tab = await open();
    await tab.signIn('in', 'login', ['a@example.com', 'secret', true], 'kept', 'user-a');
    expect(await tab.logout()).toBeNull();
    const fresh = await open();
    await fresh.start('boot', 'refresh');
    await fresh.done('boot');
    expect(await fresh.state()).toMatchObject({ account: null, tab: null, local: null, pending: [] });
});

test('11: a temporary tab refreshing, impersonating, stopping and logging out never changes localStorage', async ({ open }) => {
    const tab = await open(page => page.seed('shared', 'admin', 'false'));
    await tab.start('boot', 'refresh');
    await tab.load('admin', 'admin-2', 'admin-1');
    await tab.done('boot');
    await tab.signIn('start', 'impersonate', ['user-2'], 'viewed', 'user-2');
    expect(await tab.state()).toMatchObject({ account: 'user-2', tab: 'viewed', local: 'shared' });
    await tab.signIn('stop', 'stopImpersonating', [], 'admin-3', 'admin-1');
    expect(await tab.state()).toMatchObject({ account: 'admin-1', tab: 'admin-3', local: 'shared' });
    expect(await tab.logout()).toBe('shared');
    expect(await tab.state()).toMatchObject({ account: null, tab: null, local: 'shared', pending: [] });
});

test('12: a legacy tab token equal to localStorage becomes remembered, a different one temporary', async ({ open }) => {
    const same = await open(tab => tab.seed('shared', 'shared'));
    await same.start('boot', 'refresh');
    await same.load('shared', 'shared-2', 'user-a');
    await same.done('boot');
    expect(await same.state()).toMatchObject({ account: 'user-a', tab: 'shared-2', persistent: 'true', local: 'shared-2' });
    const other = await open(tab => tab.seed('shared-2', 'private'));
    await other.start('boot', 'refresh');
    await other.load('private', 'private-2', 'user-b');
    await other.done('boot');
    expect(await other.state()).toMatchObject({ account: 'user-b', tab: 'private-2', persistent: 'false', local: 'shared-2' });
});

test('13: a remembered tab sees localStorage change to another user and publishes them on its next refresh', async ({ open }) => {
    const first = await open();
    await first.signIn('in', 'login', ['a@example.com', 'secret', true], 'x', 'user-x');
    const second = await open();
    await second.seed('y');
    await expect.poll(async () => (await first.state()).tab).toBe('y');
    await first.start('next', 'refresh');
    await first.load('y', 'y-2', 'user-y');
    await first.done('next');
    expect(await first.state()).toMatchObject({ account: 'user-y', tab: 'y-2', local: 'y-2' });
});

test('14: a sign-in aborted after its response stores and publishes nothing', async ({ open }) => {
    const tab = await open();
    await tab.start('in', 'login', 'a@example.com', 'secret', true);
    await tab.reply('/auth/login', { token: 'kept' });
    await tab.reply('/auth/refresh', { token: 'kept' }, 200, 'kept');
    await tab.reply('/accounts', { id: 'user-a', membershipState: 2 }, 200, 'kept', 'in');
    await tab.done('in', 'aborted');
    expect(await tab.state()).toMatchObject({ account: null, tab: null, local: null, published: [] });
});

test('14: an impersonation aborted after its response stores and publishes nothing', async ({ open }) => {
    const tab = await open();
    await tab.signIn('in', 'login', ['a@example.com', 'secret', true], 'admin', 'admin-1');
    await tab.start('start', 'impersonate', 'user-2');
    await tab.reply('/auth/impersonate?', { token: 'viewed' });
    await tab.reply('/auth/refresh', { token: 'viewed' }, 200, 'viewed');
    await tab.reply('/accounts', { id: 'user-2', membershipState: 2 }, 200, 'viewed', 'start');
    await tab.done('start', 'aborted');
    expect(await tab.state()).toMatchObject({ account: 'admin-1', tab: 'admin', local: 'admin', published: ['admin-1'] });
});

test('14: a refresh preempted after its response stores and publishes nothing', async ({ open }) => {
    const tab = await open();
    await tab.signIn('in', 'login', ['a@example.com', 'secret', true], 'admin', 'admin-1');
    await tab.start('next', 'refresh');
    await tab.reply('/auth/refresh', { token: 'admin-2' }, 200, 'admin');
    await expect.poll(async () => (await tab.state()).pending).toEqual(['/accounts Bearer admin-2']);
    await tab.page.evaluate(() => {
        const page = window as unknown as { tab: { reply: (path: string, body: unknown, status: number) => boolean; start: (name: string, method: string, args: unknown[]) => void } };
        page.tab.reply('/accounts', { id: 'admin-1', membershipState: 2 }, 200);
        page.tab.start('again', 'login', ['b@example.com', 'secret', true]);
    });
    await tab.done('next');
    expect(await tab.state()).toMatchObject({ account: 'admin-1', tab: 'admin', local: 'admin', published: ['admin-1'] });
});
