export type Request = {
    kind: string;
    icon: string;
    colour: string;
    member: string;
    date: string;
    before: string;
    after: string;
    reason: string;
    reviewers: { name: string; status: 'approved' | 'pending' | 'rejected'; me?: boolean }[];
    waiting?: boolean;
    override?: boolean;
};

export const commandRequests: Request[] = [
    { kind: 'Promotion', icon: 'stars', colour: '#6fb87a', member: 'Pte.Ellingham.O', date: '3 Dec 2026, 20:11 · by Lt.Varley.M', before: 'Private', after: 'Lance Corporal', reason: 'Leads a fireteam well on main ops', waiting: true, reviewers: [{ name: 'Maj.Ashworth.R', status: 'approved' }, { name: 'You', status: 'pending', me: true }] },
    { kind: 'Role', icon: 'assignment_ind', colour: '#9b85c8', member: 'Pte.Ellingham.O', date: '3 Dec 2026, 20:14 · by Lt.Varley.M', before: 'Rifleman', after: 'Section 2iC', reason: 'Goes with the promotion', waiting: true, reviewers: [{ name: 'Maj.Ashworth.R', status: 'pending' }, { name: 'You', status: 'pending', me: true }] },
    { kind: 'Transfer', icon: 'swap_horiz', colour: '#6498d4', member: 'Pte.Wren.B', date: '1 Dec 2026, 18:40 · by CSgt.Moorcroft.A', before: 'Reserves', after: 'Boat Troop', reason: 'Back from long-term LOA', waiting: true, override: true, reviewers: [{ name: 'You', status: 'pending', me: true }, { name: 'WO2.Kendrick.D', status: 'pending' }] },
    { kind: 'LOA', icon: 'event_busy', colour: '#e8b540', member: 'Pte.Fenwick.C', date: '28 Nov 2026, 14:23 · by Pte.Fenwick.C', before: 'Sat 12 Dec', after: 'Mon 14 Dec', reason: 'Out with family for the weekend', override: true, reviewers: [{ name: 'CSgt.Moorcroft.A', status: 'approved' }, { name: 'LCpl.Fairbairn.G', status: 'pending' }] },
    { kind: 'Chain of command position', icon: 'military_tech', colour: '#b8966c', member: 'Sgt.Holloway.P', date: '27 Nov 2026, 21:02 · by Maj.Ashworth.R', before: 'None', after: 'NCOiC of SFM', reason: 'Has run SFM since the last NCOiC left', override: true, reviewers: [{ name: 'WO2.Kendrick.D', status: 'pending' }] },
    { kind: 'Discharge', icon: 'person_off', colour: '#d04444', member: 'Pte.Gallagher.S', date: '25 Nov 2026, 19:55 · by WO2.Kendrick.D', before: 'Active member', after: 'Discharged', reason: 'Inactive for 8 weeks with no LOA', reviewers: [{ name: 'Maj.Ashworth.R', status: 'rejected' }, { name: 'CSgt.Moorcroft.A', status: 'approved' }] },
];

export const commandRequestHistory = [
    { icon: 'check_circle', colour: '#8fc79a', member: 'Pte.Kowalski.J', verb: 'promoted to', value: 'Lance Corporal', detail: 'Approved · 3 Dec · Maj.Ashworth.R and You' },
    { icon: 'cancel', colour: '#ef8a80', member: 'Pte.Abernethy.F', verb: 'stays in', value: 'Mortars', detail: 'Rejected · 2 Dec · WO2.Kendrick.D' },
    { icon: 'check_circle', colour: '#8fc79a', member: 'LCpl.Fairbairn.G', verb: 'is now', value: 'Combat Medic', detail: 'Approved · 30 Nov · CSgt.Moorcroft.A and WO2.Kendrick.D' },
    { icon: 'gavel', colour: '#e0c27a', member: 'Rct.Haldane.I', verb: 'moved to', value: 'Reserves', detail: 'Overridden · 29 Nov · Maj.Ashworth.R' },
    { icon: 'check_circle', colour: '#8fc79a', member: 'Pte.Dunmore.W', verb: 'away', value: 'Sat 28 Nov', detail: 'Approved · 27 Nov · CSgt.Moorcroft.A' },
];
