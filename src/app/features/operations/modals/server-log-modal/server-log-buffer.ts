import { extractRptTags, highlightRptLine, RptLogLevel } from '../../utils/rpt-syntax-highlighter';
import { addSearchHighlights } from './server-log-search';
import { ServerLogHost } from './server-log-host';

export function clearLogBuffers(host: ServerLogHost, clearFilters: boolean, scrollToBottomOnLoad: boolean): void {
    host.rawLines = [];
    host.rawBaseHtml = [];
    host.rawBaseHighlightedLines = [];
    host.rawLineTags = [];
    host.logLines = [];
    host.highlightedLines = [];
    host.viewLineEntries = [];
    host.displayedIndices = [];
    if (clearFilters) {
        host.selectedMods.clear();
        host.selectedComponents.clear();
        host.selectedLevels.clear();
        host.availableMods = [];
        host.availableComponents = [];
        host.availableLevels = [];
    }
    host.projection = null;
    host.baseHtml = [];
    host.baseHighlightedLines = [];
    host.pendingAppendLines = [];
    if (host.appendRafId !== null) {
        cancelAnimationFrame(host.appendRafId);
        host.appendRafId = null;
    }
    host.isLoading = true;
    host.searchResults = [];
    host.searchMatchLines = new Set();
    host.totalMatches = 0;
    host.currentSearchIndex = -1;
    host.linkedLineIndex = -1;
    host.scrollToBottomOnLoad = scrollToBottomOnLoad;
}

export function ingestRawLines(host: ServerLogHost, lines: string[]): void {
    const startRaw = host.rawLines.length;
    const startDisplayed = host.logLines.length;

    for (const line of lines) {
        const html = highlightRptLine(line);
        const safe = host.sanitizer.bypassSecurityTrustHtml(html);
        host.rawLines.push(line);
        host.rawBaseHtml.push(html);
        host.rawBaseHighlightedLines.push(safe);
        host.rawLineTags.push(extractRptTags(line));
    }

    const filtered = hasActiveFilter(host);
    for (let i = startRaw; i < host.rawLines.length; i++) {
        if (!filtered || lineMatchesFilter(host, i)) {
            appendDisplayed(host, i);
        }
    }

    recomputeAvailableFilters(host);

    const query = host.searchQuery.trim();
    if (query) {
        const lower = query.toLowerCase();
        for (let displayed = startDisplayed; displayed < host.logLines.length; displayed++) {
            if (host.logLines[displayed].toLowerCase().includes(lower)) {
                host.searchResults.push({ lineIndex: displayed, text: host.logLines[displayed] });
                host.searchMatchLines.add(displayed);
                host.totalMatches++;
                if (host.currentSearchIndex < 0) {
                    host.currentSearchIndex = host.searchResults.length - 1;
                }
            }
        }
    }
}

export function appendDisplayed(host: ServerLogHost, rawIdx: number): void {
    host.displayedIndices.push(rawIdx);
    host.logLines.push(host.rawLines[rawIdx]);
    host.baseHtml.push(host.rawBaseHtml[rawIdx]);
    const baseSafe = host.rawBaseHighlightedLines[rawIdx];
    host.baseHighlightedLines.push(baseSafe);
    if (host.searchQuery.trim()) {
        host.highlightedLines.push(host.sanitizer.bypassSecurityTrustHtml(addSearchHighlights(host.rawBaseHtml[rawIdx], host.searchQuery)));
    } else {
        host.highlightedLines.push(baseSafe);
    }
}

export function hasActiveFilter(host: ServerLogHost): boolean {
    return host.selectedMods.size > 0 || host.selectedComponents.size > 0 || host.selectedLevels.size > 0;
}

export function lineMatchesFilter(host: ServerLogHost, rawIdx: number): boolean {
    const tags = host.rawLineTags[rawIdx];
    if (!tags) {
        return true;
    }
    if (host.selectedMods.size > 0 && !tags.mods.some((mod) => host.selectedMods.has(mod))) {
        return false;
    }
    if (host.selectedComponents.size > 0 && !tags.components.some((component) => host.selectedComponents.has(component))) {
        return false;
    }
    if (host.selectedLevels.size > 0 && (!tags.level || !host.selectedLevels.has(tags.level))) {
        return false;
    }
    return true;
}

export function rebuildDisplayedFromRaw(host: ServerLogHost): void {
    host.displayedIndices = [];
    host.logLines = [];
    host.baseHtml = [];
    host.baseHighlightedLines = [];
    host.highlightedLines = [];
    for (let i = 0; i < host.rawLines.length; i++) {
        if (!hasActiveFilter(host) || lineMatchesFilter(host, i)) {
            appendDisplayed(host, i);
        }
    }
}

export function recomputeAvailableFilters(host: ServerLogHost): void {
    const modSet = new Set<string>();
    const compSet = new Set<string>();
    const levelSet = new Set<RptLogLevel>();
    for (let i = 0; i < host.rawLines.length; i++) {
        const tags = host.rawLineTags[i];
        if (!tags) {
            continue;
        }

        const passesMods = host.selectedMods.size === 0 || tags.mods.some((mod) => host.selectedMods.has(mod));
        const passesComps = host.selectedComponents.size === 0 || tags.components.some((component) => host.selectedComponents.has(component));
        const passesLevels = host.selectedLevels.size === 0 || (tags.level !== null && host.selectedLevels.has(tags.level));

        if (passesComps && passesLevels) {
            for (const mod of tags.mods) {
                modSet.add(mod);
            }
        }
        if (passesMods && passesLevels) {
            for (const component of tags.components) {
                compSet.add(component);
            }
        }
        if (passesMods && passesComps && tags.level) {
            levelSet.add(tags.level);
        }
    }
    host.availableMods = Array.from(modSet).sort((a, b) => a.localeCompare(b));
    host.availableComponents = Array.from(compSet).sort((a, b) => a.localeCompare(b));
    const levelOrder: RptLogLevel[] = ['error', 'warning', 'info', 'trace'];
    host.availableLevels = levelOrder.filter((level) => levelSet.has(level));
}

export function toggleSetMember<T>(set: Set<T>, value: T): void {
    if (set.has(value)) {
        set.delete(value);
    } else {
        set.add(value);
    }
}
