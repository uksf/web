import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

type Row = { id: string; livePixels?: number; originalPixels?: number | null; error?: string };

const rows = JSON.parse(readFileSync('design/reports/counts.json', 'utf8')) as Row[];
const identical = rows.filter(row => row.originalPixels === 0);
const liveMatch = rows.filter(row => row.livePixels === 0);
const failed = rows.filter(row => row.error);
const body = rows.map(row => `<tr><td>${row.id}</td><td>${row.livePixels ?? ''}</td><td>${row.originalPixels ?? ''}</td><td>${row.error ?? ''}</td></tr>`).join('');
mkdirSync('design/reports', { recursive: true });
writeFileSync('design/reports/home.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Home boards</title></head><body><h1>Home boards</h1><p>Live match ${liveMatch.length}/${rows.length}. Identical to original ${identical.length}. Errors ${failed.length}.</p><table><tr><th>Board</th><th>Live pixels</th><th>Original pixels</th><th>Error</th></tr>${body}</table></body></html>`);
console.log('wrote design/reports/home.html');
