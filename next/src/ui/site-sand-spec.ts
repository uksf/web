export const siteApproved = {
    density: 1430, drift: 0, dustCap: 0, dustPer: 0, dustLife: [1800, 2800], dustAlpha: [0.18, 0.3], dustSize: 1.4, grow: 0.35,
    life: 3570, peak: [0.9, 1.25], rampIn: 0.3, rampOut: 0.45, out: 34.8, back: 9, coast: 2000, jitter: 0.3, flip: 0.6,
    band: [30, 58], behind: 30, lead: 6, stillBelow: 0.35, spacing: 2.4, calmZone: 8, swirl: 57.5, actRef: 3, spinMemory: 2600,
    turn: 0.35, turnCap: 2.2, release: 0.6, homeMs: 1600, returnCap: 40, offsetCap: 9, grain: 3.5, stir: 1, leaveFade: 400,
    shedRate: 12, core: 6.8, birth: [5, 12], rampMs: 800, stillRate: 1.4, vacuum: 22.5, vacuumReach: 40, tau: 110, coreGrow: 2.2,
    slew: 0, rampEase: 'cubic', mapGrains: 1, pageScale: 1
};

export type SiteSpec = typeof siteApproved;

export type SandField = { w: number; h: number; c: string[]; p: number[] };

export type SandHero = { x: number; y: number; w: number; h: number };
