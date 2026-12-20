import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { createLineProjection } from '../../components/log-minimap/line-projection';
import { LOG_ITEM_SIZE, rawLineToDisplayedIndex, ServerLogHost } from './server-log-host';

export function detachViewport(host: ServerLogHost): void {
    host.viewportScrollSub?.unsubscribe();
    host.viewportScrollSub = undefined;
    host._viewport?.elementRef.nativeElement.removeEventListener('wheel', host.onWheel);
    host.selectionPreserver.detach();
    host.resizeObserver?.disconnect();
    host.resizeObserver = null;
    host._viewport = undefined;
}

export function bindViewport(host: ServerLogHost, vp: CdkVirtualScrollViewport | undefined, destroy$: Subject<void>): void {
    if (!vp || vp === host._viewport) {
        return;
    }
    detachViewport(host);
    host._viewport = vp;
    host.viewportScrollSub = vp
        .elementScrolled()
        .pipe(takeUntil(destroy$))
        .subscribe(() => {
            host.ngZone.run(() => updateViewportMetrics(host));
        });
    vp.elementRef.nativeElement.addEventListener('wheel', host.onWheel, { passive: true });
    setTimeout(() => host.selectionPreserver.attach(vp.elementRef.nativeElement));
    if (!host.charWidthPx) {
        measureCharWidth(host);
    }
    if (typeof ResizeObserver !== 'undefined') {
        host.resizeObserver = new ResizeObserver(() => {
            host.ngZone.run(() => {
                updateContentWidth(host);
                rebuildViewLines(host);
                scheduleMetricsUpdate(host);
            });
        });
        host.resizeObserver.observe(vp.elementRef.nativeElement);
    }
    scheduleMetricsUpdate(host);
    setTimeout(() => {
        updateContentWidth(host);
        rebuildViewLines(host);
        if (host.pendingScrollToBottom) {
            host.pendingScrollToBottom = false;
            setTimeout(() => scrollToBottom(host));
        } else if (host.pendingScrollToLine !== undefined) {
            const line = host.pendingScrollToLine;
            host.pendingScrollToLine = undefined;
            host.linkedLineIndex = rawLineToDisplayedIndex(host.displayedIndices, line);
            setTimeout(() => scrollToLineIndex(host, line));
        }
    });
}

export function handleWheel(host: ServerLogHost, event: WheelEvent): void {
    if (host.tailEnabled && event.deltaY < 0) {
        host.ngZone.run(() => {
            host.tailEnabled = false;
        });
    }
}

export function scheduleMetricsUpdate(host: ServerLogHost): void {
    if (host.metricsRafId !== null) {
        return;
    }
    if (typeof requestAnimationFrame !== 'undefined') {
        host.metricsRafId = requestAnimationFrame(() => {
            host.metricsRafId = null;
            host.ngZone.run(() => updateViewportMetrics(host));
        });
    } else {
        updateViewportMetrics(host);
    }
}

export function updateViewportMetrics(host: ServerLogHost): void {
    if (!host.viewport) {
        return;
    }
    const el = host.viewport.elementRef.nativeElement;
    host.viewportScrollOffset = el.scrollTop;
    host.viewportVisibleSize = host.viewport.getViewportSize();
    host.totalScrollHeight = el.scrollHeight;
}

function measureCharWidth(host: ServerLogHost): void {
    if (typeof document === 'undefined') {
        return;
    }
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return;
        }
        ctx.font = '13px Cascadia Code, Fira Code, Consolas, Monaco, monospace';
        host.charWidthPx = ctx.measureText('x').width;
    } catch {
        return;
    }
}

export function updateContentWidth(host: ServerLogHost): void {
    if (!host.viewport) {
        return;
    }
    const el = host.viewport.elementRef.nativeElement;
    const clipEl = el.querySelector?.('.line-content-clip') as HTMLElement | null;
    if (clipEl && clipEl.clientWidth > 0) {
        host.logContentWidth = clipEl.clientWidth;
    } else {
        host.logContentWidth = Math.max(0, el.clientWidth - 69);
    }
    if (host.charWidthPx > 0 && host.logContentWidth > 0) {
        host.charsPerRow = Math.max(1, Math.floor(host.logContentWidth / host.charWidthPx));
    }
}

export function rebuildViewLines(host: ServerLogHost): void {
    if (host.charsPerRow <= 0) {
        host.viewLineEntries = host.logLines.map((_, i) => ({ logLineIndex: i, subLineIndex: 0 }));
        host.projection = null;
        return;
    }
    host.projection = createLineProjection(host.logLines, host.charsPerRow);
    const entries = new Array(host.projection.viewLineCount);
    for (let view = 0; view < host.projection.viewLineCount; view++) {
        const { logLineIndex } = host.projection.getViewLine(view);
        entries[view] = { logLineIndex, subLineIndex: view - host.projection.logLineToViewLine(logLineIndex) };
    }
    host.viewLineEntries = entries;
}

export function scrollToLineIndex(host: ServerLogHost, lineNumber: number): void {
    if (!host.viewport) {
        return;
    }
    const displayedIndex = rawLineToDisplayedIndex(host.displayedIndices, lineNumber);
    if (displayedIndex < 0) {
        return;
    }
    const viewLineIndex = host.projection ? host.projection.logLineToViewLine(displayedIndex) : displayedIndex;
    const viewportSize = host.viewport.getViewportSize();
    const offset = viewLineIndex * LOG_ITEM_SIZE;
    const centeredOffset = Math.max(0, offset - viewportSize / 2 + LOG_ITEM_SIZE / 2);
    host.viewport.scrollToOffset(centeredOffset);
}

export function scrollToComputedBottom(host: ServerLogHost): void {
    if (!host.viewport) {
        return;
    }
    const contentHeight = host.viewLineEntries.length * LOG_ITEM_SIZE;
    const el = host.viewport.elementRef.nativeElement;
    const spacer = el.querySelector('.cdk-virtual-scroll-spacer') as HTMLElement | null;
    if (spacer) {
        spacer.style.height = `${contentHeight}px`;
    }
    const viewportSize = host.viewport.getViewportSize();
    host.viewport.scrollToOffset(Math.max(0, el.scrollHeight - viewportSize));
}

export function scrollToBottom(host: ServerLogHost): void {
    if (host.viewport) {
        host.viewport.scrollTo({ bottom: 0 });
    }
}

export function scrollToSearchResult(host: ServerLogHost): void {
    if (!host.viewport || host.currentSearchIndex < 0 || host.currentSearchIndex >= host.searchResults.length) {
        return;
    }
    const logLineIndex = host.searchResults[host.currentSearchIndex].lineIndex;
    const viewLineIndex = host.projection ? host.projection.logLineToViewLine(logLineIndex) : logLineIndex;
    const viewportSize = host.viewport.getViewportSize();
    const offset = viewLineIndex * LOG_ITEM_SIZE;
    const centeredOffset = Math.max(0, offset - viewportSize / 2 + LOG_ITEM_SIZE / 2);
    host.viewport.scrollToOffset(centeredOffset);
}

export function scrollToLogLine(host: ServerLogHost, lineIndex: number): void {
    if (!host.viewport) {
        return;
    }
    host.tailEnabled = false;
    const viewLineIndex = host.projection ? host.projection.logLineToViewLine(lineIndex) : lineIndex;
    const viewportSize = host.viewport.getViewportSize();
    const offset = viewLineIndex * LOG_ITEM_SIZE;
    const centeredOffset = Math.max(0, offset - viewportSize / 2 + LOG_ITEM_SIZE / 2);
    host.viewport.scrollToOffset(centeredOffset);
}

export function copySelectedLogText(host: ServerLogHost, event: ClipboardEvent): void {
    if (!host.viewport) {
        return;
    }
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed) {
        return;
    }
    const viewportEl = host.viewport.elementRef.nativeElement;
    if (!viewportEl.contains(selection.anchorNode) && !viewportEl.contains(selection.focusNode)) {
        return;
    }
    const saved = host.selectionPreserver.getSelectionRange();
    if (saved) {
        const anchorLogLine = host.viewLineEntries[saved.anchor.viewLineIndex]?.logLineIndex ?? 0;
        const focusLogLine = host.viewLineEntries[saved.focus.viewLineIndex]?.logLineIndex ?? 0;
        const isAnchorFirst = anchorLogLine < focusLogLine || (anchorLogLine === focusLogLine && saved.anchor.charOffset <= saved.focus.charOffset);
        const startLogLine = isAnchorFirst ? anchorLogLine : focusLogLine;
        const endLogLine = isAnchorFirst ? focusLogLine : anchorLogLine;
        const startChar = isAnchorFirst ? saved.anchor.charOffset : saved.focus.charOffset;
        const endChar = isAnchorFirst ? saved.focus.charOffset : saved.anchor.charOffset;
        if (startLogLine === endLogLine) {
            event.clipboardData?.setData('text/plain', host.logLines[startLogLine]?.substring(startChar, endChar) ?? '');
        } else {
            const lines = host.logLines.slice(startLogLine, endLogLine + 1);
            lines[0] = lines[0].substring(startChar);
            lines[lines.length - 1] = lines[lines.length - 1].substring(0, endChar);
            event.clipboardData?.setData('text/plain', lines.join('\n'));
        }
        event.preventDefault();
        return;
    }
    const range = selection.getRangeAt(0);
    const logLineElements = viewportEl.querySelectorAll('.log-line[data-log-line]');
    let minLine = Infinity;
    let maxLine = -Infinity;
    for (const el of logLineElements) {
        if (range.intersectsNode(el)) {
            const idx = parseInt(el.getAttribute('data-log-line')!, 10);
            minLine = Math.min(minLine, idx);
            maxLine = Math.max(maxLine, idx);
        }
    }
    if (minLine > maxLine) {
        return;
    }
    if (minLine === maxLine) {
        let matchCount = 0;
        for (const el of logLineElements) {
            if (range.intersectsNode(el)) {
                matchCount++;
            }
        }
        if (matchCount <= 1) {
            return;
        }
    }
    event.clipboardData?.setData('text/plain', host.logLines.slice(minLine, maxLine + 1).join('\n'));
    event.preventDefault();
}
