export type SandBoard = {
    w: number;
    h: number;
    c: string[];
    p: number[];
};

export function paintCanvas(canvas: HTMLCanvasElement, board: SandBoard) {
    canvas.width = board.w;
    canvas.height = board.h;
    const context = canvas.getContext('2d');
    if (!context) return;
    const p = board.p;
    for (let i = 0; i < p.length; i += 5) {
        context.fillStyle = board.c[p[i + 4]];
        context.globalAlpha = p[i + 3] / 100;
        const size = p[i + 2] / 10;
        context.fillRect(p[i] - size / 2, p[i + 1] - size / 2, size, size);
    }
    context.globalAlpha = 1;
}
