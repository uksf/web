import { RptLogSearchResult } from '../../models/game-server';
import { ServerLogHost } from './server-log-host';
import { scrollToSearchResult } from './server-log-viewport';

export function addSearchHighlights(html: string, query: string): string {
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(${escapedQuery})`, 'gi');
    return html.replace(/(<[^>]+>)|([^<]+)/g, (_match, tag: string, text: string) => {
        if (tag) {
            return tag;
        }
        return text.replace(pattern, '<mark class="search-term">$1</mark>');
    });
}

export function rehighlightForSearch(host: ServerLogHost): void {
    host.highlightedLines = [...host.baseHighlightedLines];
    if (!host.searchQuery.trim()) {
        return;
    }
    for (const result of host.searchResults) {
        const i = result.lineIndex;
        if (i < host.baseHtml.length) {
            host.highlightedLines[i] = host.sanitizer.bypassSecurityTrustHtml(addSearchHighlights(host.baseHtml[i], host.searchQuery));
        }
    }
}

export function searchLog(host: ServerLogHost): void {
    if (!host.searchQuery.trim()) {
        host.searchResults = [];
        host.searchMatchLines = new Set();
        host.totalMatches = 0;
        host.currentSearchIndex = -1;
        host.highlightedLines = [...host.baseHighlightedLines];
        return;
    }
    const query = host.searchQuery.toLowerCase();
    const results: RptLogSearchResult[] = [];
    for (let i = 0; i < host.logLines.length; i++) {
        if (host.logLines[i].toLowerCase().includes(query)) {
            results.push({ lineIndex: i, text: host.logLines[i] });
        }
    }
    host.searchResults = results;
    host.searchMatchLines = new Set(results.map((result) => result.lineIndex));
    host.totalMatches = results.length;
    host.currentSearchIndex = results.length > 0 ? 0 : -1;
    rehighlightForSearch(host);
    if (host.currentSearchIndex >= 0 && !host.tailEnabled) {
        scrollToSearchResult(host);
    }
}

export function searchStep(host: ServerLogHost, direction: 1 | -1): void {
    if (!host.searchResults.length) {
        return;
    }
    host.tailEnabled = false;
    const count = host.searchResults.length;
    host.currentSearchIndex = (host.currentSearchIndex + direction + count) % count;
    scrollToSearchResult(host);
}

export function nearestSearchResult(host: ServerLogHost, lineIndex: number): number {
    if (!host.searchResults.length) {
        return -1;
    }
    let nearestIndex = 0;
    let nearestDistance = Math.abs(host.searchResults[0].lineIndex - lineIndex);
    for (let i = 1; i < host.searchResults.length; i++) {
        const distance = Math.abs(host.searchResults[i].lineIndex - lineIndex);
        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestIndex = i;
        }
    }
    return nearestIndex;
}
