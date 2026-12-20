import { clearLogBuffers, ingestRawLines, rebuildDisplayedFromRaw, recomputeAvailableFilters } from './server-log-buffer';
import { searchLog } from './server-log-search';
import { rawLineToDisplayedIndex, ServerLogHost } from './server-log-host';
import { detachViewport, rebuildViewLines, scheduleMetricsUpdate, scrollToBottom, scrollToComputedBottom, scrollToLineIndex } from './server-log-viewport';

export function resubscribeToLog(host: ServerLogHost): void {
    host.subscribeGeneration++;
    detachViewport(host);
    clearLogBuffers(host, true, host.tailEnabled);
    host.serversHub.invoke('SubscribeToLog', host.server.id, host.activeSource);
}

export async function switchLogSource(host: ServerLogHost, sourceName: string): Promise<void> {
    if (!sourceName || sourceName === host.activeSource) {
        return;
    }
    host.subscribeGeneration++;
    await host.serversHub.invoke('UnsubscribeFromLog', host.server.id, host.activeSource);
    detachViewport(host);
    clearLogBuffers(host, false, true);
    host.activeSource = sourceName;
    host.serversHub.invoke('SubscribeToLog', host.server.id, sourceName);
}

export function receiveLogContent(host: ServerLogHost, serverId: string, source: string, lines: string[], isComplete: boolean): void {
    if (serverId !== host.server.id || source !== host.activeSource) {
        return;
    }
    ingestRawLines(host, lines);
    rebuildViewLines(host);
    if (isComplete) {
        host.isLoading = false;
        if (host.searchQuery.trim()) {
            searchLog(host);
        }
        const shouldScrollToBottom = host.tailEnabled || host.scrollToBottomOnLoad;
        host.scrollToBottomOnLoad = false;
        if (host.pendingScrollToLine !== undefined) {
            if (host.viewport) {
                const line = host.pendingScrollToLine;
                host.pendingScrollToLine = undefined;
                host.linkedLineIndex = rawLineToDisplayedIndex(host.displayedIndices, line);
                setTimeout(() => scrollToLineIndex(host, line));
            }
        } else if (shouldScrollToBottom) {
            if (host.viewport) {
                setTimeout(() => scrollToBottom(host));
            } else {
                host.pendingScrollToBottom = true;
            }
        }
    }
    scheduleMetricsUpdate(host);
}

export function receiveLogAppend(host: ServerLogHost, serverId: string, source: string, lines: string[]): void {
    if (serverId !== host.server.id || source !== host.activeSource) {
        return;
    }
    host.pendingAppendLines.push(...lines);
    scheduleAppendFlush(host);
}

function scheduleAppendFlush(host: ServerLogHost): void {
    if (host.appendRafId !== null) {
        return;
    }
    if (typeof requestAnimationFrame !== 'undefined') {
        host.appendRafId = requestAnimationFrame(() => {
            host.appendRafId = null;
            host.ngZone.run(() => flushPendingAppends(host));
        });
    } else {
        flushPendingAppends(host);
    }
}

function flushPendingAppends(host: ServerLogHost): void {
    const lines = host.pendingAppendLines;
    if (!lines.length) {
        return;
    }
    host.pendingAppendLines = [];
    host.selectionPreserver.saveBeforeUpdate();
    ingestRawLines(host, lines);
    rebuildViewLines(host);
    if (host.tailEnabled) {
        scrollToComputedBottom(host);
    }
    scheduleMetricsUpdate(host);
}

export function applyFilterChange(host: ServerLogHost): void {
    rebuildDisplayedFromRaw(host);
    recomputeAvailableFilters(host);
    host.linkedLineIndex = -1;
    if (host.searchQuery.trim()) {
        searchLog(host);
    } else {
        host.searchResults = [];
        host.searchMatchLines = new Set();
        host.totalMatches = 0;
        host.currentSearchIndex = -1;
    }
    rebuildViewLines(host);
    scheduleMetricsUpdate(host);
    if (host.tailEnabled) {
        setTimeout(() => scrollToBottom(host));
    }
}
