export const members = [
    { id: 'm-varley', displayName: 'Lt.Varley.M' }, { id: 'm-pemberton', displayName: 'Capt.Pemberton.L' },
    { id: 'm-holloway', displayName: 'Sgt.Holloway.P' }, { id: 'm-okafor', displayName: 'Cpl.Okafor.N' },
    { id: 'm-calloway', displayName: 'FltLt.Calloway.E' }, { id: 'm-fairbairn', displayName: 'LCpl.Fairbairn.G' },
    { id: 'm-ashworth', displayName: 'Maj.Ashworth.R' }, { id: 'm-thackeray', displayName: 'Sgt.Thackeray.B' },
    { id: 'member-1', displayName: 'SqnLdr.Hartley.J' }, { id: 'admin-1', displayName: 'SqnLdr.Hartley.J' },
];

export const units = [{ id: 'u-sabre', name: 'Sabre Squadron' }, { id: 'u-jsfaw', name: 'JSFAW' }, { id: 'u-sfsg', name: 'SFSG' }];
export const ranks = [{ name: 'Private' }, { name: 'Corporal' }, { name: 'Sergeant' }, { name: 'Lieutenant' }];

export const boardList = [
    ['Campaign: Kestrel Ridge', 7, '#2196f3'], ['Website roadmap', 6, '#7b1fa2'],
    ['Mission maker modpack requests', 6, '#ff9800'], ['Unit Tasks', 4, '#ffc107'],
    ['Campaign: Saltmarsh', 4, '#4caf50'], ['Campaign: Hollow Crown', 4, '#f44336'],
    ['Training calendar', 5, '#009688'], ['JSFAW procedures', 3, '#616161'],
].map(([name, memberCount, color], index) => ({ id: name === 'Unit Tasks' ? 'unit-tasks' : `board-${index}`, name, color, memberCount }));

const memberName = (id: string) => members.find(member => member.id === id)?.displayName ?? null;

export type FixtureCard = ReturnType<typeof card>;

export function card(id: string, title: string, assigneeId: string | null, labels: string[] = [], extra: Record<string, unknown> = {}) {
    return {
        id, title, detail: '', labels, assigneeId, assigneeName: assigneeId ? memberName(assigneeId) : null,
        createdBy: 'm-ashworth', createdByName: 'Maj.Ashworth.R', createdAt: '2026-11-20T10:00:00Z', closedAt: null as string | null,
        order: 0, commentThreadId: `thread-${id}` as string | null,
        activity: [{ userName: 'Maj.Ashworth.R', timestamp: '2026-11-20T10:00:00Z', description: 'created this card' }],
        ...extra
    };
}

export function unitTasks() {
    const columns: [string, ReturnType<typeof card>[]][] = [
        ['Todo', [card('c1', 'Write troop leader course notes', 'm-varley', ['Training']), card('c2', 'Kestrel Ridge: op 4 briefing slides', 'm-pemberton')]],
        ['Blocked', [card('c3', 'Replace old boat models', 'm-holloway', ['Modpack'])]],
        ['In Progress', [card('c4', 'Drone operator course', 'm-okafor', ['Training'], {
            detail: 'Run a two-evening course for FPV drone pairs. Cover launch, recovery, and spotting for mortars.',
            activity: [
                { userName: 'Maj.Ashworth.R', timestamp: '2026-11-20T10:00:00Z', description: 'created this card' },
                { userName: 'Maj.Ashworth.R', timestamp: '2026-11-21T10:00:00Z', description: 'assigned Cpl.Okafor.N' },
                { userName: 'Cpl.Okafor.N', timestamp: '2026-11-22T10:00:00Z', description: 'moved this card to In Progress' },
            ]
        }), card('c5', 'Update JTAC brevity card', 'm-calloway')]],
        ['Review', [card('c6', 'Medic kit list v3', 'm-fairbairn', ['Docs'])]],
        ['Done', [card('c7', 'Use of assets SOP', 'm-ashworth', ['Docs']), card('c8', 'Rehearse casualty drills', 'm-thackeray', ['Training']), card('c9', 'Night insertion training', 'm-varley'), card('c10', 'Reformat joining instructions', 'm-ashworth', ['Docs'])]],
    ];
    return {
        id: 'unit-tasks', name: 'Unit Tasks', color: '#ffc107', labels: ['Training', 'Modpack', 'Docs'],
        permissions: { units: ['u-sabre'], members: ['m-holloway'], expandToSubUnits: true },
        members: members.slice(0, 8),
        columns: columns.map(([name, cards], key) => ({ key, name, cards, totalCards: cards.length }))
    };
}
