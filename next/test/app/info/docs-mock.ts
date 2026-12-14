import { http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';

const root = '000000000000000000000000';
const none = () => ({ members: [] as string[], units: [] as string[], rank: '', expandToSubUnits: true });
const permissions = () => ({ viewers: none(), collaborators: none() });

export const sopText = JSON.stringify({ ops: [
    { insert: 'This SOP covers casualty handling from point of wounding to handover at the CCP. Every member must know the drills in sections 1 and 2.\n' },
    { insert: '1. Care under fire' }, { insert: '\n', attributes: { header: 2 } },
    { insert: 'Return fire and win the firefight.' }, { insert: '\n', attributes: { list: 'ordered' } },
    { insert: 'Direct the casualty to move to cover, or drag them if they cannot.' }, { insert: '\n', attributes: { list: 'ordered' } },
    { insert: 'Apply a tourniquet to any catastrophic limb bleed.' }, { insert: '\n', attributes: { list: 'ordered' } },
    { insert: '2. Tactical field care' }, { insert: '\n', attributes: { header: 2 } },
    { insert: 'Check airway, breathing, and circulation.' }, { insert: '\n', attributes: { list: 'bullet' } },
    { insert: 'Pack and dress wounds. Give fluids if the casualty is in shock.' }, { insert: '\n', attributes: { list: 'bullet' } },
    { insert: 'Send a 9-liner to the troop net.' }, { insert: '\n', attributes: { list: 'bullet' } },
    { insert: '3. Kit carried by role' }, { insert: '\n', attributes: { header: 2 } },
    { insert: 'Rifleman carries 2 tourniquets and 6 bandages.\n' },
] });

type Doc = { id: string; folder: string; name: string; lastUpdated: string; owner: string; permissions: ReturnType<typeof permissions>; inheritedPermissions: ReturnType<typeof permissions>; canWrite: boolean };
type Folder = { id: string; parent: string; name: string; owner: string; permissions: ReturnType<typeof permissions>; inheritedPermissions: ReturnType<typeof permissions>; effectivePermissions: ReturnType<typeof permissions>; documents: Doc[]; canWrite: boolean };

function doc(id: string, folder: string, name: string, lastUpdated: string): Doc {
    return { id, folder, name, lastUpdated, owner: 'm-ashworth', permissions: permissions(), inheritedPermissions: permissions(), canWrite: true };
}

function folder(id: string, name: string, documents: Doc[] = [], parent = root): Folder {
    const viewers = { ...none(), units: ['u-sabre'], members: ['m-holloway'] };
    return { id, parent, name, owner: 'm-ashworth', permissions: { viewers, collaborators: none() }, inheritedPermissions: permissions(), effectivePermissions: { viewers, collaborators: none() }, documents, canWrite: true };
}

export function docsState() {
    return {
        folders: [
            folder('f-aviation', 'Aviation', [doc('d-heli', 'f-aviation', 'Helicopter SOP', '2026-11-01T10:00:00Z')]),
            folder('f-basic', 'Basic Training', [doc('d-w1', 'f-basic', 'Week 1: Fieldcraft', '2026-12-01T10:00:00Z'), doc('d-w2', 'f-basic', 'Week 2: Weapons handling', '2026-12-02T10:00:00Z'), doc('d-w3', 'f-basic', 'Week 3: Section battle drills', '2026-12-03T10:00:00Z')]),
            folder('f-medical', 'Medical', [doc('d-sop', 'f-medical', 'Casualty care SOP', '2026-12-11T10:00:00Z'), doc('d-kit', 'f-medical', 'Medic kit list', '2026-12-09T10:00:00Z')]),
            folder('f-mission', 'Mission Making', [doc('d-mm', 'f-mission', 'Mission template', '2026-10-01T10:00:00Z')]),
            folder('f-signals', 'Signals', [doc('d-sig', 'f-signals', 'Radio procedure', '2026-10-02T10:00:00Z')]),
            folder('f-sfsg', 'SFSG'),
        ],
        content: { 'd-sop': { text: sopText, lastUpdated: '2026-12-11T10:00:00Z' } } as Record<string, { text: string; lastUpdated: string }>,
        contentStatus: 200
    };
}

export type DocsState = ReturnType<typeof docsState>;

export function docsHandlers(state: DocsState): RequestHandler[] {
    const find = (id: unknown) => state.folders.find(item => item.id === id);
    const ok = () => new HttpResponse(null, { status: 200 });
    return [
        http.get(`${apiUrl}/docs/folders`, () => HttpResponse.json(state.folders)),
        http.post(`${apiUrl}/docs/folders`, async ({ request }) => {
            const body = await request.json() as { parent: string; name: string; owner: string };
            state.folders.push({ ...folder(`f-new-${state.folders.length}`, body.name, [], body.parent), owner: body.owner });
            return ok();
        }),
        http.put(`${apiUrl}/docs/folders/:id`, async ({ request, params }) => {
            const body = await request.json() as { name: string };
            const target = find(params.id);
            if (target) target.name = body.name;
            return ok();
        }),
        http.delete(`${apiUrl}/docs/folders/:id`, ({ params }) => { state.folders = state.folders.filter(item => item.id !== params.id); return ok(); }),
        http.post(`${apiUrl}/docs/folders/:id/documents`, async ({ request, params }) => {
            const body = await request.json() as { name: string };
            const target = find(params.id);
            if (!body.name.trim()) return HttpResponse.json({ error: 'Name is required', statusCode: 400 }, { status: 400 });
            target?.documents.push(doc(`d-new-${Date.now()}`, String(params.id), body.name, new Date().toISOString()));
            return ok();
        }),
        http.get(`${apiUrl}/docs/folders/:id/documents/:doc`, ({ params }) => {
            const found = find(params.id)?.documents.find(item => item.id === params.doc);
            return found ? HttpResponse.json(found) : HttpResponse.json({ error: 'Document not found', statusCode: 400 }, { status: 400 });
        }),
        http.put(`${apiUrl}/docs/folders/:id/documents/:doc`, async ({ request, params }) => {
            const body = await request.json() as { name: string };
            const found = find(params.id)?.documents.find(item => item.id === params.doc);
            if (found) found.name = body.name;
            return ok();
        }),
        http.delete(`${apiUrl}/docs/folders/:id/documents/:doc`, ({ params }) => {
            const target = find(params.id);
            if (target) target.documents = target.documents.filter(item => item.id !== params.doc);
            return ok();
        }),
        http.get(`${apiUrl}/docs/folders/:id/documents/:doc/content`, ({ params }) => state.contentStatus !== 200
            ? HttpResponse.json({ error: 'You do not have permission to view this document', statusCode: state.contentStatus }, { status: state.contentStatus })
            : HttpResponse.json(state.content[String(params.doc)] ?? { text: JSON.stringify({ ops: [{ insert: 'Draft\n' }] }), lastUpdated: '2026-12-01T10:00:00Z' })),
        http.put(`${apiUrl}/docs/folders/:id/documents/:doc/content`, async ({ request, params }) => {
            const body = await request.json() as { newText: string; lastKnownUpdated: string };
            const current = state.content[String(params.doc)];
            if (current && current.lastUpdated !== body.lastKnownUpdated) return HttpResponse.json({ error: 'Document has been updated since you last loaded it', statusCode: 400 }, { status: 400 });
            state.content[String(params.doc)] = { text: body.newText, lastUpdated: '2026-12-14T12:00:00Z' };
            return HttpResponse.json(state.content[String(params.doc)]);
        }),
    ];
}
