import { secretField } from './feedback-redact';

function directText(node: HTMLElement): string {
    if (secretField(node)) return '';
    return [...node.childNodes].filter(child => child.nodeType === Node.TEXT_NODE).map(child => child.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim();
}

function paint(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const nodes = document.body.querySelectorAll('*');
    let drawn = 0;
    for (const node of nodes) {
        if (drawn > 500 || !(node instanceof HTMLElement) || node.closest('[data-feedback-capture]')) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2 || rect.bottom < 0 || rect.right < 0 || rect.top > height || rect.left > width) continue;
        const style = getComputedStyle(node);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        if (style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent') {
            ctx.fillStyle = style.backgroundColor;
            ctx.fillRect(rect.left, rect.top, Math.min(rect.width, width), Math.min(rect.height, height));
        }
        const text = directText(node).slice(0, 80);
        if (!text) continue;
        ctx.fillStyle = style.color;
        ctx.font = `${style.fontSize} ${style.fontFamily}`;
        ctx.fillText(text, Math.max(0, rect.left + 2), Math.min(height - 4, rect.top + 14));
        drawn += 1;
    }
}

export async function captureViewport(): Promise<Blob> {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('screenshot');
    const token = getComputedStyle(document.documentElement);
    ctx.fillStyle = token.getPropertyValue('--bg').trim() || getComputedStyle(document.body).backgroundColor;
    ctx.fillRect(0, 0, width, height);
    paint(ctx, width, height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.72));
    if (!blob || blob.size < 8 || blob.size > 3_800_000) throw new Error('screenshot');
    return blob;
}

export function blobBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const value = reader.result;
            if (typeof value !== 'string') {
                reject(new Error('screenshot'));
                return;
            }
            const comma = value.indexOf(',');
            resolve(comma === -1 ? value : value.slice(comma + 1));
        };
        reader.onerror = () => reject(new Error('screenshot'));
        reader.readAsDataURL(blob);
    });
}
