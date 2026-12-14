export type CommandOrgMember = {
    name: string;
    role: string;
    country: 'gb' | 'ie' | 'ca' | 'nl' | 'de';
    details?: { rank: string; unit: string; units: string[]; unitBadge?: string; training: string[]; medic: boolean; engineer: boolean; attachment?: string; rankHover?: boolean };
};

export const commandOrgGroups = [
    { unit: 'UKSF', depth: 0 }, { unit: 'Sabre Squadron', depth: 1, count: 2 },
    { member: 'LtCol.Ashworth.R', depth: 2 }, { member: 'WO2.Kendrick.D', depth: 2 },
    { unit: 'Strike Element', depth: 2 }, { unit: 'Air Troop', depth: 3, count: 1 },
    { member: 'LAC.Ellingham.O', depth: 4 }, { unit: 'Boat Troop', depth: 3, count: 3 },
    { member: 'LCpl.Fairbairn.G', depth: 4 }, { member: 'Pte.Kowalski.J', depth: 4 }, { member: 'Pte.Dunmore.W', depth: 4 },
    { unit: 'Mobility Troop', depth: 3, count: 1 }, { member: 'Pte.Fenwick.C', depth: 4 },
    { unit: 'Support Element', depth: 2 }, { unit: 'SFM', depth: 3, count: 1 },
    { member: 'Sgt.Holloway.P', depth: 4 }, { unit: 'Mortars', depth: 3, count: 1 },
    { member: 'OffCdt.Abernethy.F', depth: 4 },
];

export const commandOrgCoc = ['Sgt.Holloway.P', 'OffCdt.Abernethy.F', 'LCpl.Fairbairn.G', 'Pte.Kowalski.J', 'Pte.Dunmore.W', 'Pte.Fenwick.C'];

export const commandOrgMembers: CommandOrgMember[] = [
    { name: 'OffCdt.Abernethy.F', role: 'Platoon Mortarman', country: 'gb' },
    { name: 'LtCol.Ashworth.R', role: 'Director Special Forces', country: 'gb' },
    { name: 'FS.Brennan.C', role: 'JSFAW Instructor', country: 'gb' },
    { name: 'FltLt.Calloway.E', role: '2iC JSFAW', country: 'ie' },
    { name: 'SAC.Draycott.H', role: 'JSFAW Pilot', country: 'ca' },
    { name: 'Pte.Dunmore.W', role: 'Rifleman (AT)', country: 'gb' },
    { name: 'LAC.Ellingham.O', role: 'JSFAW Instructor', country: 'gb' },
    { name: 'LCpl.Fairbairn.G', role: 'Combat Medic', country: 'gb', details: { rank: 'Lance Corporal', unit: 'Boat Troop', units: ['Boat Troop', 'Pathfinders'], training: ['Basic Training', 'Combat Medic', 'Fast Rope Qualified'], medic: true, engineer: false } },
    { name: 'Pte.Fenwick.C', role: 'Rifleman', country: 'gb' },
    { name: 'Pte.Gallagher.S', role: 'Rifleman', country: 'gb' },
    { name: 'Rct.Haldane.I', role: 'Trainee', country: 'gb' },
    { name: 'SqnLdr.Hartley.J', role: 'Commanding Officer JSFAW', country: 'gb' },
    { name: 'Sgt.Holloway.P', role: 'NCOiC SFM', country: 'nl', details: { rank: 'Sergeant', unit: 'SFM', units: ['SFM', 'Pathfinders', 'SR6 Side Op Missions'], unitBadge: 'NCOiC', training: ['Basic Training', 'Combat Medic', 'Adv Medical 1', 'Adv Medical 2', 'Fast Rope Qualified', 'Night Vision'], medic: true, engineer: false, attachment: 'Boat Troop', rankHover: true } },
    { name: 'WO2.Kendrick.D', role: 'Commander Officer Strike', country: 'gb' },
    { name: 'Pte.Kowalski.J', role: 'Gunner', country: 'de' },
];
