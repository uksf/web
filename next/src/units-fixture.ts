export type Attachment = { icon: string; title: string; label: string; via?: string };
export type UnitMember = { name: string; position?: string; role?: string; attachment?: Attachment };
export type Unit = { id: string; name: string; callsign?: string; primary?: boolean; members: UnitMember[]; children?: Unit[]; groups?: Unit[][] };

const medic: Attachment = { icon: 'medical_services', title: 'Attached combat medic', label: 'Attached medic' };
const m = (name: string, position?: string, role?: string): UnitMember => ({ name, ...(position ? { position } : {}), ...(role ? { role } : {}) });
const unit = (id: string, name: string, callsign: string | undefined, members: UnitMember[], extra: Partial<Unit> = {}): Unit => ({ id, name, ...(callsign ? { callsign } : {}), members, ...extra });

export const airTroop = unit('air-troop', 'Air Troop', 'Kestrel', [
    m('Lt.Varley.M', '1iC', 'Troop Leader'), m('Sgt.Thackeray.B', '2iC', 'Team Leader'), m('Cpl.Whitlock.S', '3iC', 'Section 2iC'),
    m('LCpl.Sinclair.R', undefined, 'Marksman'), m('Pte.Ellingham.O', undefined, 'Rifleman'), { name: 'Pte.Rook.D', role: 'Combat Medic', attachment: medic },
]);

const strike = unit('strike-element', 'Strike Element', 'Lancaster', [m('Capt.Pemberton.L', '1iC')], {
    primary: true,
    groups: [[
        airTroop,
        unit('boat-troop', 'Boat Troop', 'Raider', [m('CSgt.Moorcroft.A', '1iC'), m('LCpl.Fairbairn.G', '2iC'), m('Pte.Kowalski.J'), m('Pte.Dunmore.W'), { name: 'Pte.Ash.T', attachment: medic }]),
        unit('mobility-troop', 'Mobility Troop', 'Claymore', [m('Cpl.Okafor.N', '1iC'), m('Pte.Marchetti.L', '2iC'), m('Pte.Fenwick.C')]),
    ], [
        unit('reserves', 'Reserves', 'Guardian 1-R', [m('Pte.Gallagher.S'), m('Pte.Wren.B')]),
        unit('basic-training', 'Basic Training Unit', undefined, [m('Rct.Haldane.I'), m('Rct.Prentice.V'), m('Rct.Quarry.Z')]),
    ]],
});

const support = unit('support-element', 'Support Element', undefined, [], {
    primary: true,
    groups: [[
        unit('sfm', 'SFM', 'Reaper', [m('Sgt.Holloway.P', '1iC'), { name: 'Pte.Rook.D', attachment: { ...medic, via: 'Air Troop' } }, { name: 'Pte.Ash.T', attachment: { ...medic, via: 'Boat Troop' } }]),
        unit('sfc', 'SFC', 'Fortune', [m('Cpl.Lindqvist.E', '1iC'), m('Pte.Hale.M')]),
    ], [
        unit('mortars', 'Mortars', 'Chaos', [m('Pte.Abernethy.F')]),
        unit('snipers', 'Snipers', 'Ghost', [m('LCpl.Nakamura.K', '1iC')]),
    ]],
});

export const orbat = unit('uksf', 'UKSF', 'Zero', [], {
    primary: true,
    children: [
        unit('sabre', 'Sabre Squadron', 'Sabre', [m('Maj.Ashworth.R', '1iC'), m('WO2.Kendrick.D', 'NCOiC')], { primary: true, children: [strike, support] }),
        unit('jsfaw', 'JSFAW', 'Hawk', [m('SqnLdr.Hartley.J', '1iC'), m('FltLt.Calloway.E', '2iC')], {
            primary: true,
            children: [unit('combat-ready', 'Combat Ready', undefined, [m('FS.Brennan.C'), m('SAC.Draycott.H')]), unit('raf-cranwell', 'RAF Cranwell', undefined, [m('LAC.Rowntree.T')])],
        }),
    ],
});

export const secondary = unit('uksf', 'UKSF', 'Zero', [], {
    primary: true,
    children: [
        unit('pathfinders', 'Pathfinders', undefined, [m('CSgt.Moorcroft.A', '1iC'), m('Cpl.Okafor.N', '2iC'), m('Cpl.Whitlock.S', '3iC'), m('Pte.Kowalski.J'), m('Pte.Marchetti.L'), m('Pte.Fenwick.C')]),
        unit('srr', 'SRR', undefined, [m('Sgt.Thackeray.B', '1iC'), m('LCpl.Sinclair.R', '2iC'), m('Pte.Ellingham.O')]),
        unit('logistics', 'Logistics', undefined, [m('Cpl.Lindqvist.E', '1iC'), m('LCpl.Fairbairn.G', '2iC'), m('Pte.Dunmore.W')]),
    ],
});

export const auxiliary = unit('command-staff', 'Command Staff', undefined, [m('Maj.Ashworth.R'), m('SqnLdr.Hartley.J'), m('Capt.Pemberton.L'), m('FltLt.Calloway.E'), m('WO2.Kendrick.D')], {
    primary: true,
    groups: [[
        unit('sr1', 'SR1 Recruitment', undefined, [m('Maj.Ashworth.R', '1iC'), m('Sgt.Thackeray.B'), m('Cpl.Okafor.N')]),
        unit('sr2', 'SR2 Public Outreach', undefined, [m('FltLt.Calloway.E')]),
        unit('sr3', 'SR3 Development', undefined, [m('SqnLdr.Hartley.J', '1iC')]),
        unit('sr4', 'SR4 Training Instructor', undefined, [m('Maj.Ashworth.R', '1iC'), m('Lt.Varley.M'), m('CSgt.Moorcroft.A'), m('Sgt.Holloway.P'), m('Cpl.Lindqvist.E')]),
    ], [
        unit('sr5', 'SR5 Main Op Missions', undefined, [m('Capt.Pemberton.L', '1iC'), m('SqnLdr.Hartley.J'), m('WO2.Kendrick.D')]),
        unit('sr6', 'SR6 Side Op Missions', undefined, [m('Lt.Varley.M', '1iC'), m('Sgt.Thackeray.B'), m('LCpl.Nakamura.K')]),
        unit('sr7', 'SR7 Personnel & Processing', undefined, [m('Maj.Ashworth.R', '1iC'), m('SqnLdr.Hartley.J')]),
    ]],
});

export const subUnits = (item: Unit) => item.children ?? item.groups?.flat() ?? [];

export function unitPath(root: Unit, id: string): Unit[] {
    if (root.id === id) return [root];
    for (const child of subUnits(root)) {
        const path = unitPath(child, id);
        if (path.length) return [root, ...path];
    }
    return [];
}
