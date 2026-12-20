import { Component, ElementRef, ViewChild, OnDestroy, input, output, effect, AfterViewInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { RptLogSearchResult } from '../../models/game-server';
import { classifyRptLine, type RptColorSegment } from '../../utils/rpt-syntax-highlighter';
import { createLineProjection, type LineProjection } from './line-projection';
import { generateCharBitmaps, type CharAtlas } from './minimap-char-renderer';
import { parseHexColor } from './log-minimap-layout';
import { MinimapPainter, type MinimapPaintView } from './log-minimap-paint';
import { dragMinimap, dragScrollbar, startMinimapGesture, startScrollbarGesture, type PointerView } from './log-minimap-pointer';

export { computeMinimapLayout } from './log-minimap-layout';

@Component({
    selector: 'app-log-minimap',
    templateUrl: './log-minimap.component.html',
    styleUrls: ['./log-minimap.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: true
})
export class LogMinimapComponent implements AfterViewInit, OnDestroy {
    private hostRef = inject(ElementRef);
    private painter = new MinimapPainter();

    logLines = input<string[]>([]);
    searchResults = input<RptLogSearchResult[]>([]);
    searchQuery = input<string>('');
    currentSearchIndex = input<number>(-1);
    viewportOffset = input<number>(0);
    viewportSize = input<number>(0);
    totalHeight = input<number>(0);
    itemSize = input<number>(20);
    contentWidth = input<number>(0);

    scrollToLine = output<number>();
    scrollToOffset = output<number>();

    @ViewChild('contentCanvas') contentCanvasRef!: ElementRef<HTMLCanvasElement>;
    @ViewChild('overlayCanvas') overlayCanvasRef!: ElementRef<HTMLCanvasElement>;
    @ViewChild('scrollbarCanvas') scrollbarCanvasRef!: ElementRef<HTMLCanvasElement>;

    private charAtlas: CharAtlas | null = null;
    private bitmapCanvas: HTMLCanvasElement | null = null;
    private cachedSegments: RptColorSegment[][] = [];
    private lastClassifiedIndex = 0;
    private projection: LineProjection | null = null;
    private charsPerRow = Number.MAX_SAFE_INTEGER;
    private charWidthPx = 0;
    private isDragging = false;
    private isScrollbarDragging = false;
    private dragStartY = 0;
    private dragStartOffset = 0;
    private currentScale = 1;
    private currentDpr = 1;
    private contentFrameId: number | null = null;
    private overlayFrameId: number | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private bgR = 18;
    private bgG = 18;
    private bgB = 18;
    private scrollbarTrackColor = '#1c1c1c';
    private scrollbarThumbColor = '#484848';

    constructor() {
        effect(() => {
            const lines = this.logLines();
            if (lines.length > this.lastClassifiedIndex) {
                for (let i = this.lastClassifiedIndex; i < lines.length; i++) {
                    this.cachedSegments[i] = classifyRptLine(lines[i]);
                }
                this.lastClassifiedIndex = lines.length;
            } else if (lines.length < this.lastClassifiedIndex) {
                this.cachedSegments = lines.map((line) => classifyRptLine(line));
                this.lastClassifiedIndex = lines.length;
                this.painter.invalidate();
            }
            this.scheduleContentRedraw();
        });

        effect(() => {
            this.viewportOffset();
            this.viewportSize();
            this.totalHeight();
            this.searchResults();
            this.currentSearchIndex();
            this.searchQuery();
            this.scheduleOverlayRedraw();
        });

        effect(() => {
            this.viewportOffset();
            this.totalHeight();
            this.scheduleContentRedraw();
        });

        effect(() => {
            this.logLines();
            this.contentWidth();
            this.updateProjection();
            this.scheduleContentRedraw();
        });
    }

    ngAfterViewInit(): void {
        this.resolveThemeColors();
        this.initAtlas();
        this.measureCharWidth();
        this.updateProjection();
        this.resizeObserver = new ResizeObserver(() => {
            this.painter.invalidate();
            this.scheduleContentRedraw();
            this.scheduleOverlayRedraw();
        });
        this.resizeObserver.observe(this.contentCanvasRef.nativeElement);
        this.scheduleContentRedraw();
        this.scheduleOverlayRedraw();
    }

    ngOnDestroy(): void {
        if (this.contentFrameId !== null) {
            cancelAnimationFrame(this.contentFrameId);
        }
        if (this.overlayFrameId !== null) {
            cancelAnimationFrame(this.overlayFrameId);
        }
        this.resizeObserver?.disconnect();
        this.cleanupDocumentListeners();
    }

    onMinimapMouseDown(event: MouseEvent): void {
        const gesture = startMinimapGesture(event, this.pointerView(this.overlayCanvasRef.nativeElement));
        this.applyGesture(gesture, true);
    }

    onScrollbarMouseDown(event: MouseEvent): void {
        const gesture = startScrollbarGesture(event, this.pointerView(this.scrollbarCanvasRef.nativeElement));
        this.applyGesture(gesture, false);
    }

    private applyGesture(gesture: { dragStartY: number; dragStartOffset: number; scrollOffset?: number }, minimap: boolean): void {
        this.isDragging = minimap;
        this.isScrollbarDragging = !minimap;
        this.dragStartY = gesture.dragStartY;
        this.dragStartOffset = gesture.dragStartOffset;
        if (gesture.scrollOffset !== undefined) {
            this.scrollToOffset.emit(gesture.scrollOffset);
        }
        this.setupDocumentListeners();
    }

    private onDocumentMouseMove = (event: MouseEvent): void => {
        const canvas = this.isDragging ? this.overlayCanvasRef.nativeElement : this.scrollbarCanvasRef.nativeElement;
        const view = this.pointerView(canvas);
        const offset = this.isDragging
            ? dragMinimap(event, canvas, this.dragStartY, this.dragStartOffset, view)
            : this.isScrollbarDragging
              ? dragScrollbar(event, canvas, this.dragStartY, this.dragStartOffset, view)
              : undefined;
        if (offset !== undefined) {
            this.scrollToOffset.emit(offset);
        }
    };

    private onDocumentMouseUp = (): void => {
        this.isDragging = false;
        this.isScrollbarDragging = false;
        this.cleanupDocumentListeners();
    };

    private setupDocumentListeners(): void {
        document.addEventListener('mousemove', this.onDocumentMouseMove);
        document.addEventListener('mouseup', this.onDocumentMouseUp);
    }

    private cleanupDocumentListeners(): void {
        document.removeEventListener('mousemove', this.onDocumentMouseMove);
        document.removeEventListener('mouseup', this.onDocumentMouseUp);
    }

    private scheduleContentRedraw(): void {
        if (this.contentFrameId !== null) {
            return;
        }
        this.contentFrameId = requestAnimationFrame(() => {
            this.contentFrameId = null;
            this.checkDprChange();
            this.painter.drawContent(this.paintView());
        });
    }

    private scheduleOverlayRedraw(): void {
        if (this.overlayFrameId !== null) {
            return;
        }
        this.overlayFrameId = requestAnimationFrame(() => {
            this.overlayFrameId = null;
            const view = this.paintView();
            this.painter.drawOverlay(view);
            this.painter.drawScrollbar(view);
        });
    }

    private paintView(): MinimapPaintView {
        return {
            contentCanvas: this.contentCanvasRef?.nativeElement,
            overlayCanvas: this.overlayCanvasRef?.nativeElement,
            scrollbarCanvas: this.scrollbarCanvasRef?.nativeElement,
            charAtlas: this.charAtlas,
            projection: this.projection,
            cachedSegments: this.cachedSegments,
            logLines: this.logLines(),
            searchResults: this.searchResults(),
            currentSearchIndex: this.currentSearchIndex(),
            viewportOffset: this.viewportOffset(),
            viewportSize: this.viewportSize(),
            totalHeight: this.totalHeight(),
            itemSize: this.itemSize(),
            currentDpr: this.currentDpr,
            currentScale: this.currentScale,
            bgR: this.bgR,
            bgG: this.bgG,
            bgB: this.bgB,
            scrollbarTrackColor: this.scrollbarTrackColor,
            scrollbarThumbColor: this.scrollbarThumbColor,
            isDragging: this.isDragging,
            scheduleOverlayRedraw: () => this.scheduleOverlayRedraw()
        };
    }

    private pointerView(canvas: HTMLCanvasElement): PointerView {
        return {
            canvas,
            viewportOffset: this.viewportOffset(),
            viewportSize: this.viewportSize(),
            totalHeight: this.totalHeight(),
            itemSize: this.itemSize(),
            totalViewLines: this.projection?.viewLineCount ?? this.logLines().length
        };
    }

    private resolveThemeColors(): void {
        const styles = getComputedStyle(this.hostRef.nativeElement);
        const bg = styles.getPropertyValue('--minimap-bg').trim();
        const rgb = bg ? parseHexColor(bg) : null;
        if (rgb) {
            this.bgR = rgb.r;
            this.bgG = rgb.g;
            this.bgB = rgb.b;
        }
        const track = styles.getPropertyValue('--minimap-scrollbar-track').trim();
        if (track) {
            this.scrollbarTrackColor = track;
        }
        const thumb = styles.getPropertyValue('--minimap-scrollbar-thumb').trim();
        if (thumb) {
            this.scrollbarThumbColor = thumb;
        }
    }

    private initAtlas(): void {
        this.bitmapCanvas = document.createElement('canvas');
        this.currentDpr = window.devicePixelRatio ?? 1;
        this.currentScale = this.currentDpr >= 2 ? 2 : 1;
        this.charAtlas = generateCharBitmaps(this.bitmapCanvas, this.currentScale);
    }

    private measureCharWidth(): void {
        const ctx = this.bitmapCanvas?.getContext('2d');
        if (!ctx) {
            return;
        }
        ctx.font = '13px Cascadia Code, Fira Code, Consolas, Monaco, monospace';
        this.charWidthPx = ctx.measureText('x').width;
    }

    private updateProjection(): void {
        const width = this.contentWidth();
        if (width > 0 && this.charWidthPx > 0) {
            this.charsPerRow = Math.max(1, Math.floor(width / this.charWidthPx));
        }
        this.projection = createLineProjection(this.logLines(), this.charsPerRow);
    }

    private checkDprChange(): void {
        const dpr = window.devicePixelRatio ?? 1;
        const scale = dpr >= 2 ? 2 : 1;
        this.currentDpr = dpr;
        if (scale === this.currentScale) {
            return;
        }
        this.currentScale = scale;
        this.charAtlas = generateCharBitmaps(this.bitmapCanvas!, this.currentScale);
        this.painter.invalidate();
    }
}
