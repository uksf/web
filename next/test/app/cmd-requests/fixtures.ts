const me = 'admin-1';
const ids: Record<string, string> = { 'Maj.Ashworth.R': 'ashworth', 'WO2.Kendrick.D': 'kendrick', 'CSgt.Moorcroft.A': 'moorcroft', 'LCpl.Fairbairn.G': 'fairbairn', You: me };
const states = { approved: 0, rejected: 1, pending: 2 } as const;
type State = keyof typeof states;

function request(id: string, type: string, colorKey: string, recipient: string, from: string, to: string, reason: string, date: string, requester: string, reviewers: [string, State][], canOverride = false) {
    return {
        data: { id, type, displayRecipient: recipient, displayFrom: from, displayValue: to, reason, dateCreated: date, displayRequester: requester, recipient: `${id}-recipient`, requester: `${id}-requester` },
        displayReason: reason, displayType: type, iconKey: 'icon', colorKey, canOverride,
        reviews: reviewers.map(([name, state]) => ({ id: ids[name], name: name === 'You' ? 'SqnLdr.Hartley.J' : name, state: states[state] }))
    };
}

export const myRequests = [
    request('r1', 'Promotion', 'promotion', 'Pte.Ellingham.O', 'Private', 'Lance Corporal', 'Leads a fireteam well on main ops', '2026-12-03T20:11:00Z', 'Lt.Varley.M', [['Maj.Ashworth.R', 'approved'], ['You', 'pending']]),
    request('r2', 'Role', 'role', 'Pte.Ellingham.O', 'Rifleman', 'Section 2iC', 'Goes with the promotion', '2026-12-03T20:14:00Z', 'Lt.Varley.M', [['Maj.Ashworth.R', 'pending'], ['You', 'pending']]),
    request('r3', 'Transfer', 'transfer', 'Pte.Wren.B', 'Reserves', 'Boat Troop', 'Back from long-term LOA', '2026-12-01T18:40:00Z', 'CSgt.Moorcroft.A', [['You', 'pending'], ['WO2.Kendrick.D', 'pending']], true)
];

export const otherRequests = [
    request('r4', 'Loa', 'loa', 'Pte.Fenwick.C', '2026-12-12T00:00:00Z', '2026-12-14T00:00:00Z', 'Out with family for the weekend', '2026-11-28T14:23:00Z', 'Pte.Fenwick.C', [['CSgt.Moorcroft.A', 'approved'], ['LCpl.Fairbairn.G', 'pending']], true),
    request('r5', 'Chain Of Command Position', 'cocp', 'Sgt.Holloway.P', 'None', 'NCOiC of SFM', 'Has run SFM since the last NCOiC left', '2026-11-27T21:02:00Z', 'Maj.Ashworth.R', [['WO2.Kendrick.D', 'pending']], true),
    request('r6', 'Discharge', 'discharge', 'Pte.Gallagher.S', 'Active member', 'Discharged', 'Inactive for 8 weeks with no LOA', '2026-11-25T19:55:00Z', 'WO2.Kendrick.D', [['Maj.Ashworth.R', 'rejected'], ['CSgt.Moorcroft.A', 'approved']])
];

function decided(id: string, type: string, colorKey: string, recipient: string, from: string, to: string, date: string, state: State, reviewers: [string, State][], overriddenBy?: string, reason = '') {
    const item = request(id, type, colorKey, recipient, from, to, reason || 'None given', date, 'Lt.Varley.M', reviewers);
    return { ...item, displayReason: reason || 'None given', state: states[state], overridden: !!overriddenBy, overriddenBy };
}

export const history = [
    decided('h1', 'Promotion', 'promotion', 'Pte.Kowalski.J', 'Private', 'Lance Corporal', '2026-12-03T19:00:00Z', 'approved', [['Maj.Ashworth.R', 'approved'], ['You', 'approved']], undefined, 'Leads a fireteam well on main ops'),
    decided('h2', 'Transfer', 'transfer', 'Pte.Abernethy.F', 'Mortars', 'Snipers', '2026-12-02T19:00:00Z', 'rejected', [['WO2.Kendrick.D', 'rejected'], ['CSgt.Moorcroft.A', 'pending']]),
    decided('h3', 'Role', 'role', 'LCpl.Fairbairn.G', 'Rifleman', 'Combat Medic', '2026-11-30T19:00:00Z', 'approved', [['CSgt.Moorcroft.A', 'approved'], ['WO2.Kendrick.D', 'approved']]),
    decided('h4', 'Transfer', 'transfer', 'Rct.Haldane.I', 'Basic Training Unit', 'Reserves', '2026-11-29T19:00:00Z', 'approved', [['WO2.Kendrick.D', 'pending']], 'Maj.Ashworth.R'),
    decided('h5', 'Loa', 'loa', 'Pte.Dunmore.W', '2026-11-28T00:00:00Z', '2026-11-28T00:00:00Z', '2026-11-27T19:00:00Z', 'approved', [['CSgt.Moorcroft.A', 'approved']]),
    decided('h6', 'Discharge', 'discharge', 'Pte.Thornbury.K', 'Active member', 'Discharged', '2026-11-24T19:00:00Z', 'approved', [['Maj.Ashworth.R', 'approved'], ['WO2.Kendrick.D', 'approved']])
];

export const historyTotal = 1624;

export const members = [
    { id: 'ellingham', displayName: 'Pte.Ellingham.O' }, { id: 'dunmore', displayName: 'Pte.Dunmore.W' }, { id: 'kowalski', displayName: 'Pte.Kowalski.J' },
    { id: 'fairbairn', displayName: 'LCpl.Fairbairn.G' }, { id: 'wren', displayName: 'Pte.Wren.B' }, { id: 'holloway', displayName: 'Sgt.Holloway.P' },
    { id: 'fenwick', displayName: 'Pte.Fenwick.C' }, { id: 'gallagher', displayName: 'Pte.Gallagher.S' }
];

export const roster = [
    { id: 'ellingham', rank: 'Private', roleAssignment: 'Rifleman' }, { id: 'dunmore', rank: 'Private', roleAssignment: 'Combat Medic' }, { id: 'kowalski', rank: 'Private', roleAssignment: '' },
    { id: 'fairbairn', rank: 'Lance Corporal', roleAssignment: 'Rifleman' }, { id: 'wren', rank: 'Private', roleAssignment: 'Rifleman' }, { id: 'holloway', rank: 'Sergeant', roleAssignment: 'Rifleman' }
];
export const ranks = [{ name: 'Sergeant', abbreviation: 'Sgt' }, { name: 'Corporal', abbreviation: 'Cpl' }, { name: 'Lance Corporal', abbreviation: 'LCpl' }, { name: 'Private', abbreviation: 'Pte' }];
export const roles = { roles: [{ name: 'Rifleman' }, { name: 'Section 2IC' }, { name: 'Combat Medic' }] };
export const units = [{ id: 'boat', name: 'Boat Troop', chainOfCommand: {} }, { id: 'air', name: 'Air Troop', chainOfCommand: {} }, { id: 'reserves', name: 'Reserves', members: ['wren'], chainOfCommand: {} }];
export const memberUnits = [{ id: 'sfm', name: 'SFM', chainOfCommand: { first: 'other' } }, { id: 'pathfinders', name: 'Pathfinders', chainOfCommand: {} }];
export const trainings = [{ id: 'fastrope', name: 'Fast Rope Qualified' }, { id: 'nv', name: 'Night Vision' }, { id: 'medic', name: 'Combat Medic' }];
export const heldTraining: Record<string, string[]> = { ellingham: ['nv'], fairbairn: ['fastrope', 'nv'] };
