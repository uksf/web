export const LINE_HEIGHT_PX = 2;

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
    const match = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (!match) {
        return null;
    }
    return { r: parseInt(match[1], 16), g: parseInt(match[2], 16), b: parseInt(match[3], 16) };
}

export function computeMinimapLayout(
    scrollTop: number,
    viewportSize: number,
    totalHeight: number,
    canvasHeight: number,
    totalLines: number,
    itemSize: number
): { startLine: number; visibleLines: number; sliderTop: number; sliderHeight: number } {
    const visibleLines = Math.floor(canvasHeight / LINE_HEIGHT_PX);

    if (totalLines <= 0) {
        return { startLine: 0, visibleLines, sliderTop: 0, sliderHeight: 0 };
    }

    const contentHeight = totalLines * itemSize;

    if (contentHeight <= viewportSize) {
        const minimapContentHeight = totalLines * LINE_HEIGHT_PX;
        const sliderHeight = Math.min(minimapContentHeight, canvasHeight);
        return { startLine: 0, visibleLines, sliderTop: 0, sliderHeight };
    }

    const viewportLineCount = viewportSize / itemSize;
    const sliderHeight = Math.max(Math.round(viewportLineCount * LINE_HEIGHT_PX), 20);
    const maxSliderTop = Math.max(0, canvasHeight - sliderHeight);
    const maxScroll = totalHeight - viewportSize;
    const computedSliderRatio = maxScroll > 0 ? maxSliderTop / maxScroll : 0;
    const rawSliderTop = scrollTop * computedSliderRatio;
    const viewportFirstLineFrac = Math.min(scrollTop / itemSize, totalLines - 1);
    const exactLinesAbove = rawSliderTop / LINE_HEIGHT_PX;
    const totalScrollLines = Math.ceil(totalHeight / itemSize);
    const maxStartLine = Math.max(0, totalScrollLines - visibleLines);
    const startLine = Math.max(0, Math.min(Math.round(viewportFirstLineFrac - exactLinesAbove), maxStartLine));
    const sliderTop = Math.max(0, Math.min(Math.round((viewportFirstLineFrac - startLine) * LINE_HEIGHT_PX), maxSliderTop));

    return { startLine, visibleLines, sliderTop, sliderHeight };
}

export function scrollbarThumb(
    canvasHeight: number,
    totalHeight: number,
    viewportSize: number,
    viewportOffset: number
): { top: number; height: number } {
    if (totalHeight <= 0) {
        return { top: 0, height: canvasHeight };
    }
    const thumbHeight = Math.max(Math.round((viewportSize / totalHeight) * canvasHeight), 20);
    const maxScroll = totalHeight - viewportSize;
    const maxThumbTop = canvasHeight - thumbHeight;
    const scrollFraction = maxScroll > 0 ? viewportOffset / maxScroll : 0;
    const top = Math.round(scrollFraction * maxThumbTop);
    return { top: Math.max(0, Math.min(top, maxThumbTop)), height: thumbHeight };
}
