import { RptLogSearchResult } from '../../models/game-server';
import { RPT_COLORS, type RptColorSegment } from '../../utils/rpt-syntax-highlighter';
import type { LineProjection } from './line-projection';
import { fillBackground, renderLineToImageData, type CharAtlas } from './minimap-char-renderer';
import { computeMinimapLayout, LINE_HEIGHT_PX, scrollbarThumb } from './log-minimap-layout';

const MINIMAP_WIDTH = 120;
const SCROLLBAR_THUMB_RADIUS = 4;
const SCROLLBAR_TRACK_RADIUS = 4;
const SEARCH_MARKER_COLOR = 'rgba(255, 200, 0, 0.5)';
const SEARCH_MARKER_ACTIVE_COLOR = 'rgba(255, 200, 0, 0.9)';

export interface MinimapPaintView {
    contentCanvas?: HTMLCanvasElement;
    overlayCanvas?: HTMLCanvasElement;
    scrollbarCanvas?: HTMLCanvasElement;
    charAtlas: CharAtlas | null;
    projection: LineProjection | null;
    cachedSegments: RptColorSegment[][];
    logLines: string[];
    searchResults: RptLogSearchResult[];
    currentSearchIndex: number;
    viewportOffset: number;
    viewportSize: number;
    totalHeight: number;
    itemSize: number;
    currentDpr: number;
    currentScale: number;
    bgR: number;
    bgG: number;
    bgB: number;
    scrollbarTrackColor: string;
    scrollbarThumbColor: string;
    isDragging: boolean;
    scheduleOverlayRedraw: () => void;
}

export class MinimapPainter {
    contentImageData: ImageData | null = null;
    prevStartLine = -1;
    prevRenderedCount = 0;

    invalidate(): void {
        this.contentImageData = null;
        this.prevStartLine = -1;
    }

    drawContent(view: MinimapPaintView): void {
        const canvas = view.contentCanvas;
        if (!canvas || !view.charAtlas) {
            return;
        }

        const displayWidth = canvas.clientWidth;
        const displayHeight = canvas.clientHeight;
        if (displayWidth === 0 || displayHeight === 0) {
            return;
        }

        const dpr = view.currentDpr;
        const scale = view.currentScale;
        const bufferWidth = Math.floor(displayWidth * dpr);
        const bufferHeight = Math.floor(displayHeight * dpr);
        canvas.width = bufferWidth;
        canvas.height = bufferHeight;
        canvas.style.width = `${displayWidth}px`;
        canvas.style.height = `${displayHeight}px`;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            return;
        }

        const proj = view.projection;
        const scaledLineHeight = LINE_HEIGHT_PX * scale;
        const totalViewLines = proj?.viewLineCount ?? view.logLines.length;
        const layout = computeMinimapLayout(view.viewportOffset, view.viewportSize, view.totalHeight, displayHeight, totalViewLines, view.itemSize);
        const endLine = Math.min(layout.startLine + layout.visibleLines, totalViewLines);
        const renderCount = endLine - layout.startLine;

        if (!this.contentImageData || this.contentImageData.width !== bufferWidth || this.contentImageData.height !== bufferHeight) {
            this.contentImageData = ctx.createImageData(bufferWidth, bufferHeight);
            this.prevStartLine = -1;
        }

        const data = this.contentImageData.data;
        fillBackground(data, bufferWidth, 0, bufferHeight, view.bgR, view.bgG, view.bgB);

        for (let i = 0; i < renderCount; i++) {
            const viewLineIdx = layout.startLine + i;
            if (!proj || viewLineIdx >= proj.viewLineCount) {
                break;
            }
            const { text, logLineIndex } = proj.getViewLine(viewLineIdx);
            const segments = logLineIndex < view.cachedSegments.length ? view.cachedSegments[logLineIndex] : [];
            renderLineToImageData(
                text,
                segments,
                view.charAtlas,
                data as Uint8ClampedArray,
                bufferWidth,
                i * scaledLineHeight,
                view.bgR,
                view.bgG,
                view.bgB,
                MINIMAP_WIDTH,
                view.currentScale
            );
        }

        ctx.putImageData(this.contentImageData, 0, 0);
        this.prevStartLine = layout.startLine;
        this.prevRenderedCount = renderCount;
        view.scheduleOverlayRedraw();
    }

    drawOverlay(view: MinimapPaintView): void {
        const canvas = view.overlayCanvas;
        if (!canvas) {
            return;
        }
        const displayWidth = canvas.clientWidth;
        const displayHeight = canvas.clientHeight;
        if (displayWidth === 0 || displayHeight === 0) {
            return;
        }

        const dpr = view.currentDpr;
        canvas.width = Math.floor(displayWidth * dpr);
        canvas.height = Math.floor(displayHeight * dpr);
        canvas.style.width = `${displayWidth}px`;
        canvas.style.height = `${displayHeight}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return;
        }

        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, displayWidth, displayHeight);

        const totalLines = view.projection?.viewLineCount ?? view.logLines.length;
        if (totalLines === 0) {
            return;
        }

        const layout = computeMinimapLayout(view.viewportOffset, view.viewportSize, view.totalHeight, displayHeight, totalLines, view.itemSize);
        this.drawSearchMarkers(ctx, view, displayWidth, layout.startLine, layout.visibleLines);

        ctx.fillStyle = view.isDragging ? 'rgba(255, 255, 255, 0.15)' : 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(0, layout.sliderTop, displayWidth, layout.sliderHeight);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, layout.sliderTop + 0.5, displayWidth - 1, layout.sliderHeight - 1);
    }

    drawScrollbar(view: MinimapPaintView): void {
        const canvas = view.scrollbarCanvas;
        if (!canvas) {
            return;
        }
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (width === 0 || height === 0) {
            return;
        }

        const dpr = view.currentDpr;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return;
        }

        ctx.scale(dpr, dpr);
        ctx.fillStyle = view.scrollbarTrackColor;
        roundRect(ctx, 0, 0, width, height, SCROLLBAR_TRACK_RADIUS);
        ctx.fill();

        const thumb = scrollbarThumb(height, view.totalHeight, view.viewportSize, view.viewportOffset);
        ctx.fillStyle = view.scrollbarThumbColor;
        roundRect(ctx, 0, thumb.top, width, thumb.height, SCROLLBAR_THUMB_RADIUS);
        ctx.fill();

        const results = view.searchResults;
        const proj = view.projection;
        const totalViewLines = proj?.viewLineCount ?? view.logLines.length;
        if (results.length === 0 || totalViewLines <= 0) {
            return;
        }

        const contentH = totalViewLines * view.itemSize;
        for (let i = 0; i < results.length; i++) {
            const viewLineIdx = proj ? proj.logLineToViewLine(results[i].lineIndex) : results[i].lineIndex;
            const viewLineCount = proj ? proj.getViewLineCountForLogLine(results[i].lineIndex) : 1;
            const y = Math.round(((viewLineIdx * view.itemSize) / contentH) * height);
            const markerH = Math.max(2, Math.round(((viewLineCount * view.itemSize) / contentH) * height));
            ctx.fillStyle = i === view.currentSearchIndex ? SEARCH_MARKER_ACTIVE_COLOR : SEARCH_MARKER_COLOR;
            ctx.fillRect(0, y, width, markerH);
        }
    }

    private drawSearchMarkers(ctx: CanvasRenderingContext2D, view: MinimapPaintView, width: number, startLine: number, visibleLines: number): void {
        const results = view.searchResults;
        if (!results.length) {
            return;
        }
        const endLine = startLine + visibleLines;
        const proj = view.projection;
        for (let i = 0; i < results.length; i++) {
            const logLineIdx = results[i].lineIndex;
            const viewLineIdx = proj ? proj.logLineToViewLine(logLineIdx) : logLineIdx;
            const viewLineCount = proj ? proj.getViewLineCountForLogLine(logLineIdx) : 1;
            if (viewLineIdx + viewLineCount <= startLine || viewLineIdx >= endLine) {
                continue;
            }
            ctx.fillStyle = i === view.currentSearchIndex ? RPT_COLORS.searchActive : RPT_COLORS.search;
            ctx.globalAlpha = i === view.currentSearchIndex ? 0.8 : 0.5;
            ctx.fillRect(0, (viewLineIdx - startLine) * LINE_HEIGHT_PX, width, viewLineCount * LINE_HEIGHT_PX);
        }
        ctx.globalAlpha = 1;
    }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}
