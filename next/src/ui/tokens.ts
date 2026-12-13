export const color = {
    bg: '#0c0b09',
    bgHero: '#100e0b',
    panel: '#1a1814',
    text: '#f5f0e6',
    dust: '#c9bfab',
    quiet: '#a39880',
    brass: '#e0c27a',
    gold: '#fec400',
    onGold: '#16120a',
    pending: '#e8a33d',
    amber: '#e8b540',
    ok: '#8fb08a',
    okStrong: '#6fb87a',
    danger: '#c94a40',
    live: '#e5484d',
    menu: '#1d1a15',
    faint: '#8f877a',
    train: '#8aa4c0',
    impersonate: '#4caf50',
} as const;

export const type = {
    font: 'Archivo, sans-serif',
    mono: '"JetBrains Mono", monospace',
    text: 14,
    section: 13,
    nav: 12,
    rail: 11,
    title: 32,
    sectionTrack: '0.04em',
} as const;

export const space = {
    s2: 2,
    s4: 4,
    s6: 6,
    s8: 8,
    s10: 10,
    s12: 12,
    s14: 14,
    s16: 16,
    s20: 20,
    s24: 24,
} as const;

export const radius = { control: 6, link: 2 } as const;

export const motion = {
    in: 240,
    out: 140,
    rise: 8,
    press: 120,
    state: 200,
    fade: 150,
} as const;

export const breakpoint = { phone: 640, tablet: 1024, desktop: 1280 } as const;

export const button = { height: 36, hero: 42 } as const;

export const layout = { list: 300, gap: 16 } as const;

export const tokens = { color, type, space, radius, motion, breakpoint, button, layout };
