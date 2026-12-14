const at = (day: string) => `${day}T12:00:00Z`;

type LoaSeed = [id: string, name: string, start: string, end: string, extra?: Partial<MockLoa>];
export type MockLoa = { id: string; submitted: string; start: string; end: string; state: number; reason: string; emergency: boolean; late: boolean; name: string; inChainOfCommand: boolean; longTerm: boolean };

const loa = ([id, name, start, end, extra]: LoaSeed): MockLoa => ({ id, name, start: at(start), end: at(end), submitted: '2026-10-01T09:00:00Z', state: 1, reason: `Reason for ${name}`, emergency: false, late: false, inChainOfCommand: false, longTerm: false, ...extra });

const currentLoasSeed: LoaSeed[] = [
    ['l1', 'Pte.Dunmore.W', '2026-09-01', '2026-12-01', { longTerm: true }],
    ['l2', 'Pte.Wren.B', '2026-09-14', '2026-12-31', { longTerm: true, late: true }],
    ['l3', 'Cpl.Whitlock.S', '2026-10-12', '2026-11-04', { longTerm: true, inChainOfCommand: true, submitted: '2026-10-19T20:42:00Z', reason: 'Away with work for the week, back for the Saturday op after next.' }],
    ['l4', 'Pte.Kowalski.J', '2026-08-20', '2027-01-31', { longTerm: true }],
    ['l5', 'LCpl.Sinclair.R', '2026-10-10', '2026-10-31'],
    ['l6', 'Cpl.Okafor.N', '2026-10-24', '2026-10-27', { late: true }],
    ['l7', 'Pte.Achebe.K', '2026-10-24', '2026-10-28', { late: true, emergency: true }],
    ['l8', 'Pte.Fenwick.C', '2026-10-26', '2026-10-28']
];
export const currentLoas = currentLoasSeed.map(loa);

const futureLoasSeed: LoaSeed[] = [
    ['l9', 'CSgt.Moorcroft.A', '2026-10-30', '2026-10-31'],
    ['l10', 'Pte.Hughes.T', '2026-10-31', '2026-10-31'],
    ['l11', 'Maj.Ashworth.R', '2026-10-31', '2026-10-31'],
    ['l12', 'Pte.Fenwick.C', '2026-10-31', '2026-10-31', { state: 0 }]
];
export const futureLoas = futureLoasSeed.map(loa);

const pastLoasSeed: LoaSeed[] = [
    ['p1', 'Pte.Gallagher.S', '2026-10-17', '2026-10-25'],
    ['p2', 'Sgt.Holloway.P', '2026-10-12', '2026-10-18'],
    ['p3', 'Pte.Marchetti.L', '2026-10-10', '2026-10-10', { state: 2 }]
];
export const pastLoas = pastLoasSeed.map(loa);

export const pastTotal = 1284;

const nations: Record<string, string> = { 'United Kingdom': 'GBR', Ireland: 'IRL', Netherlands: 'NLD', 'United States': 'USA', Sweden: 'SWE', Canada: 'CAN', Norway: 'NOR', Germany: 'DEU' };
const rosterSeed: [string, string, string, string, string][] = [
    ['United Kingdom', 'Ashworth, Robert', 'Major', 'Commanding Officer Sabre', 'Sabre Squadron'],
    ['United Kingdom', 'Hartley, James', 'Squadron Leader', 'Commanding Officer JSFAW', 'Joint Special Forces Aviation Wing'],
    ['United Kingdom', 'Pemberton, Laura', 'Captain', 'Commander Officer Strike', 'Strike Element'],
    ['Ireland', 'Calloway, Emily', 'Flight Lieutenant', '2iC JSFAW', 'Joint Special Forces Aviation Wing'],
    ['United Kingdom', 'Varley, Mark', 'Lieutenant', 'Troop Leader', 'Air Troop'],
    ['United Kingdom', 'Kendrick, Daniel', 'Warrant Officer Class 2', 'NCOiC Sabre', 'Sabre Squadron'],
    ['United Kingdom', 'Moorcroft, Alan', 'Colour Sergeant', 'Troop Leader', 'Boat Troop'],
    ['United Kingdom', 'Thackeray, Ben', 'Sergeant', 'Team Leader', 'Air Troop'],
    ['Netherlands', 'Holloway, Peter', 'Sergeant', 'NCOiC SFM', 'SFM'],
    ['United Kingdom', 'Brennan, Chris', 'Flight Sergeant', 'JSFAW Instructor', 'Combat Ready'],
    ['United States', 'Whitlock, Sam', 'Corporal', 'Section 2iC', 'Air Troop'],
    ['United Kingdom', 'Okafor, Nathan', 'Corporal', 'Team Leader', 'Mobility Troop'],
    ['Sweden', 'Lindqvist, Erik', 'Corporal', 'NCOiC SFC', 'SFC'],
    ['Canada', 'Draycott, Harvey', 'Senior Aircraftman', 'JSFAW Pilot', 'Combat Ready'],
    ['United Kingdom', 'Fairbairn, Gavin', 'Lance Corporal', 'Combat Medic', 'Boat Troop'],
    ['Norway', 'Sinclair, Ryan', 'Lance Corporal', 'Marksman', 'Air Troop'],
    ['United Kingdom', 'Ellingham, Owen', 'Private', 'Rifleman', 'Air Troop'],
    ['United Kingdom', 'Rook, Daniel', 'Private', 'Combat Medic', 'Air Troop'],
    ['Germany', 'Kowalski, Jakub', 'Private', 'Gunner', 'Boat Troop'],
    ['United Kingdom', 'Fenwick, Callum', 'Private', 'Rifleman', 'Mobility Troop']
];
export const roster = rosterSeed.map(([flag, name, rank, roleAssignment, unitAssignment], index) => ({ id: `acc-${index + 1}`, nation: nations[flag], name, rank, roleAssignment, unitAssignment }));

type Discharge = { id: string; timestamp: string; rank: string; unit: string; role: string; dischargedBy: string; reason: string };
const discharge = (id: string, timestamp: string, rank: string, unit: string, role: string, dischargedBy: string, reason: string): Discharge => ({ id, timestamp, rank, unit, role, dischargedBy, reason });
const generic = (id: string) => discharge(id, '2025-06-01T12:00:00Z', 'Private', 'Air Troop', 'Rifleman', 'Maj.Ashworth.R', 'Inactive for 6 weeks with no LOA');
const person = (index: number, name: string, count: number, extra: { reinstated?: boolean; requestExists?: boolean; discharges?: Discharge[] } = {}) => ({
    id: `dc-${index}`, accountId: `dacc-${index}`, name, reinstated: false, requestExists: false,
    discharges: Array.from({ length: count }, (_, item) => generic(`d-${index}-${item}`)), ...extra
});

export const discharges = [
    person(1, 'Hollins.B', 1), person(2, 'Royce.S', 3), person(3, 'Monteith.G', 1), person(4, 'Strand.K', 1),
    person(5, 'Ruben.P', 2, { discharges: [discharge('d-5-0', '2024-03-14T12:00:00Z', 'Private', 'Boat Troop', 'Rifleman', 'Maj.Ashworth.R', 'Inactive for 6 weeks with no LOA'), discharge('d-5-1', '2025-09-02T12:00:00Z', 'Lance Corporal', 'Mobility Troop', 'Breacher', 'WO2.Kendrick.D', 'Left to focus on studies')] }),
    person(6, 'Pask.J', 1), person(7, 'Boorman.D', 1), person(8, 'Tait.A', 1), person(9, 'Wells.D', 3), person(10, 'Cooper.A', 1),
    person(11, 'Sinclair.R', 1, { reinstated: true }), person(12, 'Tate.M', 1, { requestExists: true }), person(13, 'Buxton.J', 1), person(14, 'Oakes.K', 1),
    person(15, 'Spencer.K', 1, { reinstated: true }),
    ...Array.from({ length: 197 }, (_, index) => person(16 + index, `Former.${String(index + 1).padStart(3, '0')}`, 1))
];
