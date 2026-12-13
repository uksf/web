export type StyleDiff = {
    element: string;
    property: string;
    board: string;
    app: string;
    pick?: string;
};

const visual = /^(color|background-color|background-image|font-size|font-family|font-weight|letter-spacing|text-transform|line-height|height|width|min-height|max-height|padding|padding-top|padding-right|padding-bottom|padding-left|margin|margin-top|margin-right|margin-bottom|margin-left|border-top-width|border-right-width|border-bottom-width|border-left-width|border-top-color|border-radius|display|gap|row-gap|column-gap|box-sizing|opacity|box-shadow)$/;

export function classifyStyle(element: string, property: string, board: string, app: string): StyleDiff | null {
    if (property.startsWith('--') || property.startsWith('-webkit-')) return null;
    if (!visual.test(property)) return null;
    const left = property === 'font-family' ? board.replaceAll('"', '') : board;
    const right = property === 'font-family' ? app.replaceAll('"', '') : app;
    if (left === right) return null;
    const button = element.includes('btn') && (element.includes('sm') || element.includes('q'));
    const grown = property === 'height' && Number.parseFloat(right) - Number.parseFloat(left) === 4;
    const pick = (button && property === 'height' && left === '32px' && right === '36px') || grown ? '8B' : undefined;
    return { element, property, board: left, app: right, pick };
}
