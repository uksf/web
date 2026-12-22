import { createContext, destroyContext, domToForeignObjectSvg } from 'modern-screenshot';
import { shotClone } from './feedback-clone';

const target = 1_000_000;
const limit = 3_900_000;
const timeLimit = 12_000;
const xmlForbidden = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu;
const steps = [
    { quality: 0.85, scale: 1 },
    { quality: 0.7, scale: 1 },
    { quality: 0.5, scale: 1 },
    { quality: 0.5, scale: 0.75 },
    { quality: 0.4, scale: 0.5 }
];

async function pageImage(width: number, height: number): Promise<HTMLImageElement> {
    const context = await createContext(document.documentElement, { width, height, timeout: 1, ...shotClone(document.documentElement) });
    context.timeout = timeLimit / 2;
    try {
        const svg = await domToForeignObjectSvg(context);
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg).replace(xmlForbidden, ''))}`;
        await image.decode();
        return image;
    } finally {
        destroyContext(context);
    }
}

async function encode(image: HTMLImageElement, width: number, height: number, { quality, scale }: typeof steps[number]): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(width * scale));
    canvas.height = Math.max(1, Math.floor(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('screenshot canvas is unavailable');
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('screenshot encoding failed: the browser returned no image');
    return blob;
}

async function render(): Promise<Blob> {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const image = await pageImage(width, height);
    let blob = await encode(image, width, height, steps[0]);
    for (const step of steps.slice(1)) {
        if (blob.size <= target) return blob;
        blob = await encode(image, width, height, step);
    }
    if (blob.size > limit) throw new Error(`screenshot is ${blob.size} bytes, over the limit of ${limit}`);
    return blob;
}

export function captureViewport(): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error(`screenshot was not ready after ${timeLimit / 1000} seconds`)), timeLimit);
        render().then(resolve, reject).finally(() => window.clearTimeout(timer));
    });
}

export function blobBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const value = reader.result;
            if (typeof value !== 'string') {
                reject(new Error('screenshot could not be read: the result is not text'));
                return;
            }
            const comma = value.indexOf(',');
            resolve(comma === -1 ? value : value.slice(comma + 1));
        };
        reader.onerror = () => reject(new Error(`screenshot could not be read: ${reader.error?.message ?? 'unknown reason'}`));
        reader.readAsDataURL(blob);
    });
}
