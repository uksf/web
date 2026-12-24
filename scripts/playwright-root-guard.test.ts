import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assertNotNextSuiteRun, missingCredentialsMessage, nextSuiteSpecArgs } from './playwright-root-guard';

const cli = ['node', '/repo/node_modules/@playwright/test/cli.js', 'test'];

describe('playwright root guard', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-root-guard-'));
    fs.mkdirSync(path.join(root, 'e2e'));
    fs.writeFileSync(path.join(root, 'e2e', 'profile.spec.ts'), '');
    fs.mkdirSync(path.join(root, 'next', 'test', 'app'), { recursive: true });
    fs.writeFileSync(path.join(root, 'next', 'test', 'app', 'servers.spec.ts'), '');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('rejects a next/ spec path given from the repository root with a message that names next/', () => {
    const argv = [...cli, 'test/app/servers.spec.ts', '--workers=1'];
    expect(() => assertNotNextSuiteRun(root, argv)).toThrow(
      'Playwright was started from the repository root, which runs the Angular e2e suite in e2e/, but these specs belong to the Next.js app: test/app/servers.spec.ts. The Next.js app in next/ has its own Playwright config, dependencies, and tests under next/test. Run it from next/: cd next && bun install --frozen-lockfile && bun x playwright test <spec>.',
    );
  });

  it('rejects a spec path with a line suffix and a path prefixed with next/', () => {
    const argv = [...cli, 'test/app/servers.spec.ts:12', 'next/test/app/servers.spec.ts'];
    expect(nextSuiteSpecArgs(root, argv)).toEqual(['test/app/servers.spec.ts:12', 'next/test/app/servers.spec.ts']);
  });

  it('allows the root e2e suite, root spec paths, filters, and flag values', () => {
    expect(() => assertNotNextSuiteRun(root, cli)).not.toThrow();
    expect(nextSuiteSpecArgs(root, [...cli, 'e2e/profile.spec.ts', 'visual-baseline', '--grep', 'test', '--project', 'chromium'])).toEqual([]);
    expect(nextSuiteSpecArgs(root, [...cli, '--config=playwright.hierarchy.config.ts'])).toEqual([]);
  });

  it('ignores processes that are not the test command, such as Playwright workers', () => {
    expect(nextSuiteSpecArgs(root, ['node', 'workerProcessEntry.js', 'test/app/servers.spec.ts'])).toEqual([]);
  });

  it('names the env file and the next/ suite when root credentials are missing', () => {
    const message = missingCredentialsMessage('/repo/.env.test');
    expect(message).toBe(
      'TEST_EMAIL and TEST_PASSWORD must be set in /repo/.env.test for the Angular e2e suite in e2e/ (root playwright.config.ts). The Next.js app in next/ has its own Playwright config, dependencies, and tests under next/test. Run it from next/: cd next && bun install --frozen-lockfile && bun x playwright test <spec>.',
    );
  });
});
