import * as fs from 'fs';
import * as path from 'path';

export const nextSuiteHint =
  'The Next.js app in next/ has its own Playwright config, dependencies, and tests under next/test. Run it from next/: cd next && bun install --frozen-lockfile && bun x playwright test <spec>.';

const specFilePattern = /[\\/]|\.[cm]?[jt]sx?$/;

function stripLineSuffix(arg: string): string {
  return arg.replace(/(:\d+){1,2}$/, '');
}

function isInside(dir: string, target: string): boolean {
  const relative = path.relative(dir, target);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function nextSuiteSpecArgs(rootDir: string, argv: readonly string[]): string[] {
  const testIndex = argv.indexOf('test');
  if (testIndex < 0) {
    return [];
  }
  const nextDir = path.join(rootDir, 'next');
  return argv
    .slice(testIndex + 1)
    .filter((arg) => !arg.startsWith('-') && specFilePattern.test(stripLineSuffix(arg)))
    .filter((arg) => {
      const file = stripLineSuffix(arg);
      const fromRoot = path.resolve(rootDir, file);
      if (isInside(nextDir, fromRoot)) {
        return true;
      }
      return !fs.existsSync(fromRoot) && fs.existsSync(path.resolve(nextDir, file));
    });
}

export function wrongDirectoryMessage(specs: readonly string[]): string {
  return `Playwright was started from the repository root, which runs the Angular e2e suite in e2e/, but these specs belong to the Next.js app: ${specs.join(', ')}. ${nextSuiteHint}`;
}

export function missingCredentialsMessage(envFile: string): string {
  return `TEST_EMAIL and TEST_PASSWORD must be set in ${envFile} for the Angular e2e suite in e2e/ (root playwright.config.ts). ${nextSuiteHint}`;
}

export function assertNotNextSuiteRun(rootDir: string, argv: readonly string[]): void {
  const specs = nextSuiteSpecArgs(rootDir, argv);
  if (specs.length > 0) {
    throw new Error(wrongDirectoryMessage(specs));
  }
}
