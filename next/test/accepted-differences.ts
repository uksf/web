export type DifferenceClass = 'tab-fade' | 'rich-text-editor' | 'real-input-text' | 'board-wrong' | 'set-aside' | 'chart-internals' | 'glyph-edge' | 'invisible-structure';

export const acceptedDifferences: Record<Exclude<DifferenceClass, 'glyph-edge'>, { boards: string[]; reason: string }> = {
    'tab-fade': { boards: ['Mobile-82', 'Mobile-57', 'Mobile-60', 'Mobile-63', 'Mobile-66', ...Array.from({ length: 10 }, (_, index) => `Mobile-${89 + index}`)], reason: 'Phone tab-scroll fade rendering differs.' },
    'rich-text-editor': { boards: ['Info-6', ...['03', '04', '07', '10', '21', '22', '23', '24', '25', '43', '49'].map(id => `Ops-${id}`), 'Mobile-87'], reason: 'The functional Quill editor differs from the drawn editor.' },
    'real-input-text': { boards: [...['13', '16', '17', '18', '21'].map(id => `Cmd-${id}`), 'Ops-56', 'Mobile-96', 'Mobile-37'], reason: 'A real input renders its own text.' },
    'board-wrong': { boards: ['Mobile-32', 'Cmd-26', 'Mobile-48'], reason: 'The board shows an incorrectly placed placeholder or a disabled valid training submission.' },
    'set-aside': { boards: ['Ops-11'], reason: 'The board is set aside by the owner.' },
    'chart-internals': { boards: ['Admin-23', 'Admin-24', 'Admin-25', 'Admin-26', 'Mobile-99'], reason: 'Invisible resource chart and table internals differ.' },
    'invisible-structure': { boards: ['Apply-12'], reason: 'The loading spinner has a different class but identical appearance.' },
};

export function classesForBoard(id: string): DifferenceClass[] {
    return (Object.entries(acceptedDifferences) as [Exclude<DifferenceClass, 'glyph-edge'>, { boards: string[]; reason: string }][])
        .filter(([, entry]) => entry.boards.some(board => id === board || id.startsWith(`${board}-`)))
        .map(([kind]) => kind);
}

export type DifferencePixel = { x: number; y: number };
export type DifferenceBox = { left: number; top: number; right: number; bottom: number };

export type DifferenceScope = { paths: string[]; boxes: DifferenceBox[] };

export function acceptedClass(id: string, pixels: DifferencePixel[], differences: string[], fadeBoxes: DifferenceBox[] = [], scopes: Partial<Record<DifferenceClass, DifferenceScope>> = {}): DifferenceClass | undefined {
    const classes = classesForBoard(id);
    if (classes.includes('set-aside')) return 'set-aside';
    if (pixels.length > 0 && pixels.length <= 8 && differences.length === 0) return 'glyph-edge';
    if (classes.includes('tab-fade') && pixels.length > 0 && differences.length === 0 && pixels.every(({ x, y }) => fadeBoxes.some(box => x + 1 > box.left && x < box.right && y + 1 > box.top && y < box.bottom))) return 'tab-fade';
    for (const kind of ['rich-text-editor', 'real-input-text', 'board-wrong', 'chart-internals', 'invisible-structure'] as const) {
        const scope = scopes[kind];
        if (!classes.includes(kind) || !scope || !scope.paths.length || !scope.boxes.length) continue;
        const inside = pixels.every(({ x, y }) => scope.boxes.some(box => x >= box.left && x < box.right && y >= box.top && y < box.bottom));
        const scoped = differences.every(diff => scope.paths.some(path => {
            if (kind === 'real-input-text') return diff.startsWith(`${path}: unmatched element`) || (diff.startsWith(`${path}/`) && diff.includes(': unmatched element')) || diff.startsWith(`${path}: formControl text host geometry`);
            if (kind === 'board-wrong' && id.startsWith('Mobile-32-') && (path === '3' || path === '3/2')) return diff.startsWith(`${path} `) && / (height|perspective-origin|transform-origin|geometry):/.test(diff);
            return diff.startsWith(`${path}/`) || diff.startsWith(`${path} `) || diff.startsWith(`${path}:`);
        }));
        if (inside && scoped && (!['chart-internals', 'invisible-structure'].includes(kind) || pixels.length === 0)) return kind;
    }
    return undefined;
}
