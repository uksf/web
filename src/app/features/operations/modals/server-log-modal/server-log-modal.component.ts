import { Component, HostListener, OnInit, ViewChild, inject, NgZone, ChangeDetectionStrategy } from '@angular/core';
import { NgClass, UpperCasePipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { takeUntil } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { ScrollingModule, CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { DestroyableComponent } from '@app/shared/components/destroyable/destroyable.component';
import { TextInputComponent } from '@app/shared/components/elements/text-input/text-input.component';
import { DebouncedCallback } from '@app/shared/utils/debounce-callback';
import { ServersHubService } from '../../services/servers-hub.service';
import { GameServersService } from '../../services/game-servers.service';
import { GameServer, RptLogSource, RptLogSearchResult, StopPhase } from '../../models/game-server';
import { RptLineTags, RptLogLevel } from '../../utils/rpt-syntax-highlighter';
import { LogMinimapComponent } from '../../components/log-minimap/log-minimap.component';
import { LineProjection } from '../../components/log-minimap/line-projection';
import { VirtualScrollSelection } from '../../utils/virtual-scroll-selection';
import { copyLineLink as writeLineLink, downloadLogFile, handleLogKeydown } from './server-log-actions';
import { displayedLineNumberOf, ViewLineEntry } from './server-log-host';
import { toggleSetMember } from './server-log-buffer';
import { nearestSearchResult, searchLog, searchStep } from './server-log-search';
import { applyFilterChange, receiveLogAppend, receiveLogContent, resubscribeToLog, switchLogSource } from './server-log-session';
import { bindViewport, copySelectedLogText, detachViewport, handleWheel, scrollToBottom as scrollViewportToBottom, scrollToLogLine } from './server-log-viewport';

interface ServerLogDialogData {
    server: GameServer;
    scrollToLine?: number;
}

@Component({
    selector: 'app-server-log-modal',
    templateUrl: './server-log-modal.component.html',
    styleUrls: ['./server-log-modal.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [FormsModule, MatButtonModule, MatIconModule, MatTooltipModule, MatMenuModule, ScrollingModule, NgClass, UpperCasePipe, TextInputComponent, LogMinimapComponent]
})
export class ServerLogModalComponent extends DestroyableComponent implements OnInit {
    private dialogRef = inject(MatDialogRef<ServerLogModalComponent>);
    private data: ServerLogDialogData = inject(MAT_DIALOG_DATA);
    private gameServersService = inject(GameServersService);
    serversHub = inject(ServersHubService);
    sanitizer = inject(DomSanitizer);
    ngZone = inject(NgZone);

    server: GameServer;
    sources: RptLogSource[] = [];
    activeSource = 'Server';
    logLines: string[] = [];
    highlightedLines: SafeHtml[] = [];
    viewLineEntries: ViewLineEntry[] = [];
    displayedIndices: number[] = [];
    selectedMods = new Set<string>();
    selectedComponents = new Set<string>();
    selectedLevels = new Set<RptLogLevel>();
    availableMods: string[] = [];
    availableComponents: string[] = [];
    availableLevels: RptLogLevel[] = [];
    isLoading = true;
    tailEnabled = false;
    searchQuery = '';
    searchResults: RptLogSearchResult[] = [];
    searchMatchLines = new Set<number>();
    totalMatches = 0;
    currentSearchIndex = -1;
    isDownloading = false;
    viewportScrollOffset = 0;
    viewportVisibleSize = 0;
    totalScrollHeight = 0;
    logContentWidth = 0;
    linkedLineIndex = -1;
    rawLines: string[] = [];
    rawBaseHtml: string[] = [];
    rawBaseHighlightedLines: SafeHtml[] = [];
    rawLineTags: RptLineTags[] = [];
    baseHtml: string[] = [];
    baseHighlightedLines: SafeHtml[] = [];
    _viewport: CdkVirtualScrollViewport | undefined;
    metricsRafId: number | null = null;
    pendingScrollToBottom = false;
    projection: LineProjection | null = null;
    charWidthPx = 0;
    charsPerRow = 0;
    resizeObserver: ResizeObserver | null = null;
    pendingAppendLines: string[] = [];
    appendRafId: number | null = null;
    selectionPreserver = new VirtualScrollSelection();
    searchDebounce = new DebouncedCallback(50);
    pendingScrollToLine: number | undefined;
    scrollToBottomOnLoad = false;
    subscribeGeneration = 0;
    viewportScrollSub: Subscription | undefined;
    readonly onWheel = (event: WheelEvent) => handleWheel(this, event);

    private onReceiveLogContent = (serverId: string, source: string, lines: string[], _startLineIndex: number, isComplete: boolean) => {
        receiveLogContent(this, serverId, source, lines, isComplete);
    };

    private onReceiveLogAppend = (serverId: string, source: string, lines: string[]) => {
        receiveLogAppend(this, serverId, source, lines);
    };

    @HostListener('window:keydown', ['$event'])
    handleKeydown(event: KeyboardEvent) {
        this.onKeydown(event);
    }

    @HostListener('document:copy', ['$event'])
    handleCopy(event: ClipboardEvent) {
        copySelectedLogText(this, event);
    }

    @ViewChild(CdkVirtualScrollViewport)
    set viewport(vp: CdkVirtualScrollViewport | undefined) {
        bindViewport(this, vp, this.destroy$);
    }

    get viewport(): CdkVirtualScrollViewport | undefined {
        return this._viewport;
    }

    constructor() {
        super();
        this.server = this.data.server;
        this.pendingScrollToLine = this.data.scrollToLine;
        this.tailEnabled = this.pendingScrollToLine !== undefined ? false : this.isServerActive();
    }

    isServerActive(): boolean {
        const status = this.server.status;
        if (!status) {
            return false;
        }
        return status.running || status.launching || status.stopPhase !== StopPhase.None;
    }

    ngOnInit(): void {
        this.sources = this.server.logSources ?? [{ name: 'Server', isServer: true }];
        this.serversHub.connect();
        this.serversHub.on('ReceiveLogContent', this.onReceiveLogContent);
        this.serversHub.on('ReceiveLogAppend', this.onReceiveLogAppend);
        const generation = this.subscribeGeneration;
        this.serversHub.connected.then(() => {
            if (generation !== this.subscribeGeneration) {
                return;
            }
            this.serversHub.invoke('SubscribeToLog', this.server.id, this.activeSource);
        });
        this.serversHub.reconnected$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => resubscribeToLog(this)
        });
    }

    toggleModFilter(mod: string): void {
        toggleSetMember(this.selectedMods, mod);
        applyFilterChange(this);
    }

    toggleComponentFilter(comp: string): void {
        toggleSetMember(this.selectedComponents, comp);
        applyFilterChange(this);
    }

    clearModFilter(): void {
        if (!this.selectedMods.size) {
            return;
        }
        this.selectedMods.clear();
        applyFilterChange(this);
    }

    clearComponentFilter(): void {
        if (!this.selectedComponents.size) {
            return;
        }
        this.selectedComponents.clear();
        applyFilterChange(this);
    }

    toggleLevelFilter(level: RptLogLevel): void {
        toggleSetMember(this.selectedLevels, level);
        applyFilterChange(this);
    }

    clearLevelFilter(): void {
        if (!this.selectedLevels.size) {
            return;
        }
        this.selectedLevels.clear();
        applyFilterChange(this);
    }

    displayedLineNumber(displayedIdx: number): number {
        return displayedLineNumberOf(this.displayedIndices, displayedIdx);
    }

    switchSource(sourceName: string): Promise<void> {
        return switchLogSource(this, sourceName);
    }

    toggleTail(): void {
        this.tailEnabled = !this.tailEnabled;
        if (this.tailEnabled) {
            this.scrollToBottom();
        }
    }

    onKeydown(event: KeyboardEvent): void {
        handleLogKeydown(this, event);
    }

    onSearchChange(): void {
        this.searchDebounce.schedule(() => this.search());
    }

    search(): void {
        searchLog(this);
    }

    searchNext(): void {
        searchStep(this, 1);
    }

    searchPrev(): void {
        searchStep(this, -1);
    }

    onLineClick(lineIndex: number): void {
        const nearestIndex = this.findNearestSearchResult(lineIndex);
        if (nearestIndex < 0) {
            return;
        }
        this.currentSearchIndex = nearestIndex;
    }

    onMinimapScrollToLine(lineIndex: number): void {
        scrollToLogLine(this, lineIndex);
    }

    onMinimapScrollToOffset(offset: number): void {
        if (!this.viewport) {
            return;
        }
        this.tailEnabled = false;
        this.viewport.scrollToOffset(Math.max(0, offset));
    }

    findNearestSearchResult(lineIndex: number): number {
        return nearestSearchResult(this, lineIndex);
    }

    downloadLog(): void {
        downloadLogFile(this, this.gameServersService);
    }

    copyLineLink(event: MouseEvent, displayedIndex: number): void {
        writeLineLink(this, event, displayedIndex);
    }

    close(): void {
        this.dialogRef.close();
    }

    isSearchMatch(index: number): boolean {
        return this.searchMatchLines.has(index);
    }

    isActiveSearchMatch(index: number): boolean {
        return this.searchResults[this.currentSearchIndex]?.lineIndex === index;
    }

    trackByIndex(index: number): number {
        return index;
    }
    scrollToBottom(): void {
        scrollViewportToBottom(this);
    }

    override ngOnDestroy(): void {
        this.subscribeGeneration++;
        this.searchDebounce.cancel();
        if (this.metricsRafId !== null) {
            cancelAnimationFrame(this.metricsRafId);
        }
        if (this.appendRafId !== null) {
            cancelAnimationFrame(this.appendRafId);
        }
        detachViewport(this);
        this.serversHub.off('ReceiveLogContent', this.onReceiveLogContent);
        this.serversHub.off('ReceiveLogAppend', this.onReceiveLogAppend);
        this.serversHub.invoke('UnsubscribeFromLog', this.server.id, this.activeSource).catch(() => undefined);
        this.serversHub.disconnect();
        super.ngOnDestroy();
    }
}
