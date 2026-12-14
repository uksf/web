export type RequestDialogFixture = {
    kind: number;
    recipients: string[];
    fields: [string, string][];
    reason: string;
};

export const requestKinds = [
    ['stars', 'Promote or demote', '#6fb87a'],
    ['swap_horiz', 'Transfer', '#6498d4'],
    ['assignment_ind', 'Assign role', '#9b85c8'],
    ['military_tech', 'Chain of command position', '#b8966c'],
    ['group_off', 'Unit removal', '#d76b7c'],
    ['medical_services', 'Medic attachment', '#4ab0b8'],
    ['person_off', 'Discharge', '#d04444'],
    ['school', 'Update training', '#8fb08a'],
];

export const memberRequestFixtures: RequestDialogFixture[] = [
    { kind: 0, recipients: ['Pte.Ellingham.O'], fields: [['New rank', 'Lance Corporal']], reason: 'Leads a fireteam well on main ops' },
    { kind: 5, recipients: [], fields: [['Recipient', 'Sgt.Holloway.P'], ['Troop', 'Air Troop']], reason: 'Air Troop has no medic on main ops' },
];

export const requestDialogFixtures: RequestDialogFixture[] = [
    { kind: 0, recipients: [], fields: [['New rank', '']], reason: '' },
    { kind: 1, recipients: ['Pte.Wren.B'], fields: [['New unit', 'Boat Troop']], reason: 'Back from long-term LOA' },
    { kind: 2, recipients: ['Pte.Ellingham.O'], fields: [['New role', 'Section 2IC']], reason: 'Goes with the promotion' },
    { kind: 3, recipients: [], fields: [['Recipient', 'Sgt.Holloway.P'], ['Unit', 'SFM'], ['Position', 'NCOiC']], reason: 'Has run SFM since the last NCOiC left' },
    { kind: 4, recipients: [], fields: [['Recipient', 'Pte.Fenwick.C'], ['Unit', 'Pathfinders']], reason: 'Has not attended Pathfinders training since August' },
    { kind: 5, recipients: [], fields: [['Recipient', 'Sgt.Holloway.P'], ['Troop', 'Air Troop']], reason: 'Air Troop has no medic on main ops' },
    { kind: 6, recipients: [], fields: [['Recipient', 'Pte.Gallagher.S']], reason: 'Inactive for 8 weeks with no LOA' },
    { kind: 0, recipients: ['Pte.Ellingham.O', 'Pte.Dunmore.W'], fields: [['New rank', 'Lance Corporal']], reason: 'Both lead fireteams well on main ops' },
];
