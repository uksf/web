import { computeMinimapLayout, LINE_HEIGHT_PX, scrollbarThumb } from './log-minimap-layout';

export interface PointerView {
    canvas: HTMLCanvasElement;
    viewportOffset: number;
    viewportSize: number;
    totalHeight: number;
    itemSize: number;
    totalViewLines: number;
}

export interface PointerGesture {
    dragStartY: number;
    dragStartOffset: number;
    scrollOffset?: number;
}

export function startMinimapGesture(event: MouseEvent, view: PointerView): PointerGesture {
    event.preventDefault();
    const rect = view.canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const canvasHeight = view.canvas.clientHeight;
    const layout = computeMinimapLayout(view.viewportOffset, view.viewportSize, view.totalHeight, canvasHeight, view.totalViewLines, view.itemSize);

    if (y >= layout.sliderTop && y <= layout.sliderTop + layout.sliderHeight) {
        return { dragStartY: y, dragStartOffset: view.viewportOffset };
    }

    const clickedViewLine = layout.startLine + Math.floor(y / LINE_HEIGHT_PX);
    const clampedViewLine = Math.max(0, Math.min(clickedViewLine, view.totalViewLines - 1));
    const newOffset = Math.max(0, Math.min(clampedViewLine * view.itemSize - view.viewportSize / 2 + view.itemSize / 2, view.totalHeight - view.viewportSize));
    const newLayout = computeMinimapLayout(newOffset, view.viewportSize, view.totalHeight, canvasHeight, view.totalViewLines, view.itemSize);
    return {
        dragStartY: newLayout.sliderTop + newLayout.sliderHeight / 2,
        dragStartOffset: newOffset,
        scrollOffset: newOffset
    };
}

export function startScrollbarGesture(event: MouseEvent, view: PointerView): PointerGesture {
    event.preventDefault();
    const rect = view.canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const canvasHeight = view.canvas.clientHeight;
    const thumbRect = scrollbarThumb(canvasHeight, view.totalHeight, view.viewportSize, view.viewportOffset);

    if (y >= thumbRect.top && y <= thumbRect.top + thumbRect.height) {
        return { dragStartY: y, dragStartOffset: view.viewportOffset };
    }

    const scrollFraction = y / canvasHeight;
    const maxScroll = view.totalHeight - view.viewportSize;
    const newOffset = Math.max(0, Math.min(scrollFraction * view.totalHeight - view.viewportSize / 2, maxScroll));
    return { dragStartY: y, dragStartOffset: newOffset, scrollOffset: newOffset };
}

export function dragMinimap(event: MouseEvent, canvas: HTMLCanvasElement, dragStartY: number, dragStartOffset: number, view: PointerView): number | undefined {
    const canvasHeight = canvas.clientHeight;
    if (canvasHeight === 0) {
        return undefined;
    }
    const rect = canvas.getBoundingClientRect();
    const deltaY = event.clientY - rect.top - dragStartY;
    const layout = computeMinimapLayout(view.viewportOffset, view.viewportSize, view.totalHeight, canvasHeight, view.totalViewLines, view.itemSize);
    const maxSliderTravel = canvasHeight - layout.sliderHeight;
    if (maxSliderTravel <= 0) {
        return undefined;
    }
    const maxScroll = view.totalHeight - view.viewportSize;
    const newOffset = dragStartOffset + (deltaY / maxSliderTravel) * maxScroll;
    return Math.max(0, Math.min(newOffset, maxScroll));
}

export function dragScrollbar(event: MouseEvent, canvas: HTMLCanvasElement, dragStartY: number, dragStartOffset: number, view: PointerView): number | undefined {
    const canvasHeight = canvas.clientHeight;
    if (canvasHeight === 0) {
        return undefined;
    }
    const rect = canvas.getBoundingClientRect();
    const deltaY = event.clientY - rect.top - dragStartY;
    const thumbRect = scrollbarThumb(canvasHeight, view.totalHeight, view.viewportSize, view.viewportOffset);
    const maxThumbTravel = canvasHeight - thumbRect.height;
    if (maxThumbTravel <= 0) {
        return undefined;
    }
    const maxScroll = view.totalHeight - view.viewportSize;
    const newOffset = dragStartOffset + (deltaY / maxThumbTravel) * maxScroll;
    return Math.max(0, Math.min(newOffset, maxScroll));
}
