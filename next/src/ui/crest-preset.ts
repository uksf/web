export type CrestSpec = {
    wind: number; sandN: number; dustN: number; haze: number; dustA: number; clump: number; ripple: number; dustRip: number;
    ovalH: number; ovalL: number; fuzz: number; spacing: number; rows: number; rowGap: number; grain: number; gold: number[];
    palette: string[]; fade: number; erode: number; jitter: number; storm: number; form: number; hold: number; away: number;
    wait: number; name: string;
};

export function crestPreset(): CrestSpec {
    return {
        wind: 190, sandN: 15000, dustN: 21000, haze: 0.34, dustA: 0.3, clump: 0.8, ripple: 2.4, dustRip: 4.8, ovalH: 0.66, ovalL: 3.24, fuzz: 0.36,
        spacing: 1.15, rows: 3, rowGap: 0.95, grain: 1.5, gold: [240, 204, 128], palette: ['#c9a86a', '#d2b27a', '#bf9c60', '#cdb084', '#e4d4ae', '#d9c79e', '#e9dcbc'],
        fade: 120, erode: 1100, jitter: 480, storm: 2300, form: 1900, hold: 1700, away: 4200, wait: 1200, name: 'c'
    };
}
