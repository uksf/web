import { NgZone } from '@angular/core';
import { SafeHtml, DomSanitizer } from '@angular/platform-browser';
import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { Subscription } from 'rxjs';
import { DebouncedCallback } from '@app/shared/utils/debounce-callback';
import { GameServer, RptLogSource, RptLogSearchResult } from '../../models/game-server';
import { RptLineTags, RptLogLevel } from '../../utils/rpt-syntax-highlighter';
import { LineProjection } from '../../components/log-minimap/line-projection';
import { VirtualScrollSelection } from '../../utils/virtual-scroll-selection';
import { ServersHubService } from '../../services/servers-hub.service';

export const LOG_ITEM_SIZE = 20;

export interface ViewLineEntry {
    logLineIndex: number;
    subLineIndex: number;
}

export interface ServerLogHost {
    server: GameServer;
    activeSource: string;
    logLines: string[];
    highlightedLines: SafeHtml[];
    viewLineEntries: ViewLineEntry[];
    displayedIndices: number[];
    selectedMods: Set<string>;
    selectedComponents: Set<string>;
    selectedLevels: Set<RptLogLevel>;
    availableMods: string[];
    availableComponents: string[];
    availableLevels: RptLogLevel[];
    isLoading: boolean;
    tailEnabled: boolean;
    searchQuery: string;
    searchResults: RptLogSearchResult[];
    searchMatchLines: Set<number>;
    totalMatches: number;
    currentSearchIndex: number;
    isDownloading: boolean;
    viewportScrollOffset: number;
    viewportVisibleSize: number;
    totalScrollHeight: number;
    logContentWidth: number;
    linkedLineIndex: number;
    rawLines: string[];
    rawBaseHtml: string[];
    rawBaseHighlightedLines: SafeHtml[];
    rawLineTags: RptLineTags[];
    baseHtml: string[];
    baseHighlightedLines: SafeHtml[];
    _viewport: CdkVirtualScrollViewport | undefined;
    readonly viewport: CdkVirtualScrollViewport | undefined;
    metricsRafId: number | null;
    pendingScrollToBottom: boolean;
    projection: LineProjection | null;
    charWidthPx: number;
    charsPerRow: number;
    resizeObserver: ResizeObserver | null;
    pendingAppendLines: string[];
    appendRafId: number | null;
    selectionPreserver: VirtualScrollSelection;
    searchDebounce: DebouncedCallback;
    pendingScrollToLine: number | undefined;
    scrollToBottomOnLoad: boolean;
    subscribeGeneration: number;
    viewportScrollSub: Subscription | undefined;
    sanitizer: DomSanitizer;
    ngZone: NgZone;
    serversHub: ServersHubService;
    onWheel: (event: WheelEvent) => void;
    search(): void;
}

export function rawLineToDisplayedIndex(displayedIndices: number[], rawLineNumber: number): number {
    const rawIdx = Math.max(0, rawLineNumber - 1);
    for (let i = 0; i < displayedIndices.length; i++) {
        if (displayedIndices[i] >= rawIdx) {
            return i;
        }
    }
    return displayedIndices.length - 1;
}

export function displayedLineNumberOf(displayedIndices: number[], displayedIdx: number): number {
    const raw = displayedIndices[displayedIdx];
    return (raw ?? displayedIdx) + 1;
}
