import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';

type Member = { name: string; role?: string; chainOfCommandPosition?: string; isAttachedMedic?: boolean; attachedTroopName?: string | null };
type Node = { id: string; name: string; callsign?: string; children: Node[]; members: Member[] };

const m = (name: string, chainOfCommandPosition = '', role = ''): Member => ({ name, role, chainOfCommandPosition, isAttachedMedic: false, attachedTroopName: null });
const medic = (name: string, role = 'Combat Medic'): Member => ({ ...m(name, '', role), isAttachedMedic: true });
const via = (name: string, troop: string): Member => ({ ...m(name), attachedTroopName: troop });
const node = (id: string, name: string, callsign: string | undefined, members: Member[], children: Node[] = []): Node => ({ id, name, ...(callsign ? { callsign } : {}), members, children });

export const airTroop = node('air-troop', 'Air Troop', 'Kestrel', [m('Lt.Varley.M', '1iC', 'Troop Leader'), m('Sgt.Thackeray.B', '2iC', 'Team Leader'), m('Cpl.Whitlock.S', '3iC', 'Section 2iC'), m('LCpl.Sinclair.R', '', 'Marksman'), m('Pte.Ellingham.O', '', 'Rifleman'), medic('Pte.Rook.D')]);

const strike = node('strike-element', 'Strike Element', 'Lancaster', [m('Capt.Pemberton.L', '1iC')], [
    airTroop,
    node('boat-troop', 'Boat Troop', 'Raider', [m('CSgt.Moorcroft.A', '1iC'), m('LCpl.Fairbairn.G', '2iC'), m('Pte.Kowalski.J'), m('Pte.Dunmore.W'), medic('Pte.Ash.T')]),
    node('mobility-troop', 'Mobility Troop', 'Claymore', [m('Cpl.Okafor.N', '1iC'), m('Pte.Marchetti.L', '2iC'), m('Pte.Fenwick.C')]),
    node('reserves', 'Reserves', 'Guardian 1-R', [m('Pte.Gallagher.S'), m('Pte.Wren.B')]),
    node('basic-training', 'Basic Training Unit', undefined, [m('Rct.Haldane.I'), m('Rct.Prentice.V'), m('Rct.Quarry.Z')])
]);

const support = node('support-element', 'Support Element', undefined, [], [
    node('sfm', 'SFM', 'Reaper', [m('Sgt.Holloway.P', '1iC'), via('Pte.Rook.D', 'Air Troop'), via('Pte.Ash.T', 'Boat Troop')]),
    node('sfc', 'SFC', 'Fortune', [m('Cpl.Lindqvist.E', '1iC'), m('Pte.Hale.M')]),
    node('mortars', 'Mortars', 'Chaos', [m('Pte.Abernethy.F')]),
    node('snipers', 'Snipers', 'Ghost', [m('LCpl.Nakamura.K', '1iC')])
]);

export const combat = node('uksf', 'UKSF', 'Zero', [], [
    node('sabre', 'Sabre Squadron', 'Sabre', [m('Maj.Ashworth.R', '1iC'), m('WO2.Kendrick.D', 'NCOiC')], [strike, support]),
    node('jsfaw', 'JSFAW', 'Hawk', [m('SqnLdr.Hartley.J', '1iC'), m('FltLt.Calloway.E', '2iC')], [node('combat-ready', 'Combat Ready', undefined, [m('FS.Brennan.C'), m('SAC.Draycott.H')]), node('raf-cranwell', 'RAF Cranwell', undefined, [m('LAC.Rowntree.T')])])
]);

export const secondary = node('uksf-2', 'UKSF', 'Zero', [], [
    node('pathfinders', 'Pathfinders', undefined, [m('CSgt.Moorcroft.A', '1iC'), m('Cpl.Okafor.N', '2iC'), m('Cpl.Whitlock.S', '3iC'), m('Pte.Kowalski.J'), m('Pte.Marchetti.L'), m('Pte.Fenwick.C')]),
    node('srr', 'SRR', undefined, [m('Sgt.Thackeray.B', '1iC'), m('LCpl.Sinclair.R', '2iC'), m('Pte.Ellingham.O')]),
    node('logistics', 'Logistics', undefined, [m('Cpl.Lindqvist.E', '1iC'), m('LCpl.Fairbairn.G', '2iC'), m('Pte.Dunmore.W')])
]);

export const auxiliary = node('command-staff', 'Command Staff', undefined, [m('Maj.Ashworth.R'), m('SqnLdr.Hartley.J'), m('Capt.Pemberton.L'), m('FltLt.Calloway.E'), m('WO2.Kendrick.D')], [
    node('sr1', 'SR1 Recruitment', undefined, [m('Maj.Ashworth.R', '1iC'), m('Sgt.Thackeray.B'), m('Cpl.Okafor.N')]),
    node('sr2', 'SR2 Public Outreach', undefined, [m('FltLt.Calloway.E')]),
    node('sr3', 'SR3 Development', undefined, [m('SqnLdr.Hartley.J', '1iC')]),
    node('sr4', 'SR4 Training Instructor', undefined, [m('Maj.Ashworth.R', '1iC'), m('Lt.Varley.M'), m('CSgt.Moorcroft.A'), m('Sgt.Holloway.P'), m('Cpl.Lindqvist.E')]),
    node('sr5', 'SR5 Main Op Missions', undefined, [m('Capt.Pemberton.L', '1iC'), m('SqnLdr.Hartley.J'), m('WO2.Kendrick.D')]),
    node('sr6', 'SR6 Side Op Missions', undefined, [m('Lt.Varley.M', '1iC'), m('Sgt.Thackeray.B'), m('LCpl.Nakamura.K')]),
    node('sr7', 'SR7 Personnel & Processing', undefined, [m('Maj.Ashworth.R', '1iC'), m('SqnLdr.Hartley.J')])
]);

export const airTroopUnit = { id: 'air-troop', name: 'Air Troop', callsign: 'Kestrel', branch: 0, parent: 'strike-element', parentName: 'Strike Element', code: 'AT', unitMembers: airTroop.members };

export function unitsApi(options: { fail?: boolean } = {}): RequestHandler[] {
    const charts: Record<string, Node> = { combat, secondary, auxiliary };
    return [
        http.get(`${apiUrl}/units/chart/:type`, ({ params }) => options.fail ? HttpResponse.json({ error: 'Down', statusCode: 500 }, { status: 500 }) : HttpResponse.json(charts[String(params.type)])),
        http.get(`${apiUrl}/units/:id`, ({ params }) => params.id === 'air-troop' ? HttpResponse.json(airTroopUnit) : params.id === 'strike-element' ? HttpResponse.json({ ...airTroopUnit, id: 'strike-element', name: 'Strike Element', callsign: 'Lancaster', parent: 'sabre', parentName: 'Sabre Squadron', unitMembers: [m('Capt.Pemberton.L', '1iC', 'Officer Commanding')] }) : HttpResponse.json({ error: 'Unit not found', statusCode: 404 }, { status: 404 }))
    ];
}
