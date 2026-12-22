#!/usr/bin/env node

const usage = `Usage: node scripts/feedback.mjs <command>

Commands:
  list
  show <id>
  shot <id> <file>
  resolve <id>

  --help    print this usage and exit

Environment:
  UKSF_API_URL
  UKSF_API_TOKEN
`;

function fail(message) {
    process.stderr.write(`${message}\n`);
    process.exit(1);
}

function apiBase() {
    const value = process.env.UKSF_API_URL ?? '';
    if (!value.startsWith('http://') && !value.startsWith('https://')) fail('UKSF_API_URL must be an http(s) API base');
    return value.replace(/\/+$/u, '');
}

function token() {
    const value = process.env.UKSF_API_TOKEN ?? '';
    if (value === '') fail('UKSF_API_TOKEN is required');
    return value;
}

function captureId(value) {
    if (!value || /[\s/?#]/.test(value)) fail('id is required');
    return value;
}

async function request(path, { method = 'GET', body } = {}) {
    const headers = { Authorization: `Bearer ${token()}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let response;
    try {
        response = await fetch(`${apiBase()}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (error) {
        fail(`request failed: ${error instanceof Error ? error.message : 'network'}`);
    }
    if (path.endsWith('/screenshot')) {
        if (!response.ok) fail(`screenshot ${response.status}`);
        return { bytes: Buffer.from(await response.arrayBuffer()) };
    }
    const text = await response.text();
    let parsed = {};
    if (text) {
        try { parsed = JSON.parse(text); } catch { fail(`request ${response.status}`); }
    }
    if (!response.ok) fail(parsed.error ?? `request ${response.status}`);
    return parsed;
}

async function main() {
    const args = process.argv.slice(2);
    if (args.includes('--help') || args.includes('-h') || args.length === 0) {
        process.stdout.write(usage);
        process.exit(0);
    }
    const [command, id, file] = args;
    if (command === 'list') {
        process.stdout.write(`${JSON.stringify(await request('/feedback-captures'), null, 2)}\n`);
        return;
    }
    if (command === 'show') {
        process.stdout.write(`${JSON.stringify(await request(`/feedback-captures/${captureId(id)}`), null, 2)}\n`);
        return;
    }
    if (command === 'shot') {
        if (!file || file.includes('\0')) fail('shot needs a file path');
        const shot = await request(`/feedback-captures/${captureId(id)}/screenshot`);
        const { writeFileSync } = await import('node:fs');
        writeFileSync(file, shot.bytes);
        process.stdout.write(`${JSON.stringify({ ok: true, file })}\n`);
        return;
    }
    if (command === 'resolve') {
        process.stdout.write(`${JSON.stringify(await request(`/feedback-captures/${captureId(id)}/resolve`, { method: 'POST', body: {} }), null, 2)}\n`);
        return;
    }
    fail(`unknown command ${command}`);
}

main();
