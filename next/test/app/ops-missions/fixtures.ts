import { anvilTargetPack, ironWake3Warno, type WarnoBlock } from '../../../src/ops-missions-warno';

export const now = new Date('2026-12-10T12:00:00Z');

type Op = { insert: string; attributes?: Record<string, unknown> };

export function delta(blocks: WarnoBlock[]): string {
    const ops: Op[] = [];
    const line = (text: string, attributes?: Record<string, unknown>) => ops.push({ insert: text }, attributes ? { insert: '\n', attributes } : { insert: '\n' });
    for (const [tag, body] of blocks) {
        if (tag === 'h3') line(body, { header: 3 });
        else if (tag === 'h5') line(body, { header: 5 });
        else if (tag === 'ul') for (const item of body) line(item, { list: 'bullet' });
        else if (tag === 'table') for (const row of body.slice(1)) line(row.join(' · '), { list: 'bullet' });
        else if (tag === 'map') line(body);
        else line(body);
    }
    return JSON.stringify({ ops });
}

export const text = (value: string) => JSON.stringify({ ops: [{ insert: `${value}\n` }] });

export const campaigns = [
    { id: 'c-kestrel', name: 'Kestrel Ridge', status: 0, start: '2026-10-01T00:00:00Z', end: '2026-12-31T00:00:00Z', summary: text('Support the partner force counter-offensive to retake the Kestrel valley and the ridge line to its north. Strike Element leads each operation. Air Troop provides insertion and casevac.') },
    { id: 'c-saltmarsh', name: 'Saltmarsh', status: 2, start: '2027-01-09T00:00:00Z', end: null, summary: '' },
    { id: 'c-hollow', name: 'Hollow Crown', status: 1, start: '2026-06-06T00:00:00Z', end: '2026-09-19T00:00:00Z', summary: text('Support the Takistani government against the insurgency in the north and secure the border crossings before the elections.') },
    { id: 'c-dry', name: 'Dry Season', status: 1, start: '2026-03-07T00:00:00Z', end: '2026-05-30T00:00:00Z', summary: '' }
];

const operation = (id: string, title: string, status: number, brief: string, campaignId = 'c-kestrel') => ({ id, campaignId, title, status, brief: text(brief) });

export const operations = [
    operation('o-first', 'First Light', 2, 'Insert into the Kestrel valley and set up FOB Kestrel.'),
    operation('o-reach', 'Long Reach', 2, 'Secure the southern approach to the valley and the bridge at Gorka.'),
    operation('o-iron', 'Iron Wake', 1, 'Clear the Kestrel valley road from Hill 214 to the Pobeda dam so the partner force can move north before the winter.'),
    operation('o-heron', 'Grey Heron', 0, 'Push north over the ridge and hold the pass before the snow closes it. Strike Element clears the villages on the north slope, Air Troop moves the mortars up to the saddle, and Boat Troop keeps the reservoir open for resupply until the partner force takes over the line.'),
    operation('o-ford', 'Silent Ford', 0, 'Hold the pass at Silent Ford through the thaw.'),
    operation('o-landing', 'Low Tide', 0, 'Land on the south coast and find the radar site.', 'c-saltmarsh'),
    operation('o-step', 'First Step', 2, 'Insert into Takistan and secure FOB Loy Manara.', 'c-hollow'),
    operation('o-night', 'Long Night', 2, 'Night raids on the weapons caches in the Shamali valley.', 'c-hollow'),
    operation('o-dust', 'Dust Line', 2, 'Clear the road from Garmsar to the border crossing.', 'c-hollow'),
    operation('o-crown', 'Crown Fall', 2, 'Take the airfield at Rasman and hold it for the relief column.', 'c-hollow'),
    operation('o-dawn', 'Dry Dawn', 2, 'Patrol the island villages.', 'c-dry'),
    operation('o-dune', 'Salt Dune', 2, 'Raid the smugglers on the west coast.', 'c-dry'),
    operation('o-end', 'Last Water', 2, 'Hold the reservoir until the rains.', 'c-dry')
];

export const warno = delta(ironWake3Warno);

const mission = (id: string, operationId: string, title: string, date: string, status: number, file: string, extra: Record<string, unknown> = {}, map = 'Chernarus') => ({
    mission: { id, operationId, title, scheduledTime: `${date}T19:00:00Z`, serverId: 's-main', missionName: file ? `${file}.${map}.pbo` : '', warno: '', status, autoLaunch: status === 0 && !!file, sessionId: status === 1 ? `session-${id}` : null, ...extra },
    missionFileState: file ? 1 : 0,
    serverName: 'Main'
});

function series(operationId: string, title: string, first: string, count: number, status: number, map: string) {
    return Array.from({ length: count }, (_, index) => {
        const date = new Date(Date.parse(`${first}T00:00:00Z`) + index * 7 * 86_400_000).toISOString().slice(0, 10);
        return mission(`m-${operationId}-${index + 1}`, operationId, `${title} ${index + 1}`, date, status, `${operationId.slice(2)}_${index + 1}`, {}, map);
    });
}

export const missions = [
    mission('m-fl1', 'o-first', 'First Light 1', '2026-09-26', 1, 'kr_first_light_1'),
    mission('m-fl2', 'o-first', 'First Light 2', '2026-10-03', 1, 'kr_first_light_2'),
    mission('m-lr1', 'o-reach', 'Long Reach 1', '2026-10-10', 1, 'kr_long_reach_1'),
    mission('m-lr2', 'o-reach', 'Long Reach 2', '2026-10-17', 1, 'kr_long_reach_2'),
    mission('m-lr3', 'o-reach', 'Long Reach 3', '2026-10-24', 1, 'kr_long_reach_3'),
    mission('m-iw1', 'o-iron', 'Iron Wake 1', '2026-11-28', 1, 'kr_iron_wake_1', { warno: text('Seize Hill 214 at first light and hold it for the partner force.') }),
    mission('m-iw2', 'o-iron', 'Iron Wake 2', '2026-12-05', 1, 'kr_iron_wake_2', { warno: delta(ironWake3Warno.slice(0, 8)) }),
    mission('m-iw3', 'o-iron', 'Iron Wake 3', '2026-12-12', 0, 'kr_iron_wake_3', { warno }),
    mission('m-iw4', 'o-iron', 'Iron Wake 4', '2026-12-19', 0, 'kr_iron_wake_4', { warno: text('Hold the dam through the night against the expected counter-attack from Gorka, then clear the three villages on the east bank one at a time with Boat Troop screening the water. Expect IEDs on every approach road and snipers in the pump house.') }),
    mission('m-iw5', 'o-iron', 'Iron Wake 5', '2026-12-26', 0, ''),
    mission('m-gh1', 'o-heron', 'Grey Heron 1', '2026-12-19', 0, 'kr_grey_heron_1'),
    mission('m-gh2', 'o-heron', 'Grey Heron 2', '2027-01-02', 0, 'kr_grey_heron_2'),
    ...series('o-landing', 'Low Tide', '2027-01-09', 2, 0, 'Altis'),
    ...series('o-step', 'First Step', '2026-06-06', 2, 1, 'Takistan'),
    ...series('o-night', 'Long Night', '2026-07-04', 3, 1, 'Takistan'),
    ...series('o-dust', 'Dust Line', '2026-08-01', 4, 1, 'Takistan'),
    ...series('o-crown', 'Crown Fall', '2026-08-29', 4, 1, 'Takistan'),
    ...series('o-dawn', 'Dry Dawn', '2026-03-07', 3, 1, 'Malden'),
    ...series('o-dune', 'Salt Dune', '2026-04-04', 3, 1, 'Malden'),
    ...series('o-end', 'Last Water', '2026-05-09', 3, 1, 'Malden')
];

export const intel = [
    { id: 'i-area', scope: 0, ownerId: 'c-kestrel', title: 'Area study: Kestrel valley', body: text('The Kestrel valley runs north from Gorka to the Pobeda dam.') },
    { id: 'i-orbat', scope: 0, ownerId: 'c-kestrel', title: 'Enemy ORBAT estimate', body: text('About two companies hold the valley.') },
    { id: 'i-north', scope: 0, ownerId: 'c-hollow', title: 'Area study: Takistan north', body: text('Mountain villages along the border.') },
    { id: 'i-border', scope: 0, ownerId: 'c-hollow', title: 'Border crossing survey', body: text('Three crossings, two held by police.') },
    { id: 'i-conops', scope: 1, ownerId: 'o-iron', title: 'Iron Wake concept of operations', body: text('Clear the valley road one village at a time.') },
    { id: 'i-anvil', scope: 2, ownerId: 'm-iw3', title: 'Objective Anvil target pack', body: delta(anvilTargetPack) },
    { id: 'i-wren', scope: 2, ownerId: 'm-iw3', title: 'LZ Wren approach photos', body: text('Approach from the west over the treeline.') }
];

export const servers = [{ id: 's-main', name: 'Main', serverOption: 1 }, { id: 's-training', name: 'Training', serverOption: 0 }, { id: 's-test', name: 'Test', serverOption: 0 }];

const kb = (value: number) => Math.round(value * 1024);
const file = (name: string, map: string, size: number, date: string) => ({ name, map, path: `${name}.${map}.pbo`, size, lastModified: `${date}T20:00:00Z` });

export const activeFiles = [
    file('kr_iron_wake_3', 'Chernarus', kb(612), '2026-12-08'),
    file('kr_grey_heron_1', 'Chernarus', kb(598), '2026-12-06'),
    file('kr_iron_wake_2', 'Chernarus', kb(604), '2026-12-01'),
    file('NPCVoiceTest', 'VR', kb(44.7), '2026-11-22'),
    file('kr_iron_wake_1', 'Chernarus', kb(587), '2026-11-24'),
    file('Fieldcraft_week1', 'Takistan', kb(71.7), '2026-03-02'),
    file('UKSF_Liberation', 'Lythium', kb(10.9 * 1024), '2026-03-02'),
    file('UKSFAltisOps', 'Altis', kb(46), '2026-03-02'),
    file('UKSFATCourseV2', 'Altis', kb(87.7), '2026-03-02'),
    file('Persistence_Sandbox', 'Altis', kb(41.4), '2026-03-02'),
    file('Saltmarsh_Recce', 'Tanoa', kb(156.6), '2025-06-13'),
    file('PATCHINGTEST', 'VR', kb(74.7), '2022-08-29')
];

const maps = ['Malden', 'Kapaulio', 'Tanoa', 'Altis', 'Altis', 'Altis', 'Altis', 'Altis', 'Malden', 'Kapaulio'];
const words = ['salt_tide', 'deep_ridge', 'stone_marsh', 'crown_hollow', 'ember_fall', 'red_watch', 'red_fall', 'deep_line', 'stone_gate', 'ember_lance'];

export const archivedFiles = (count: number) => Array.from({ length: count }, (_, index) => file(`${words[index % words.length]}_${Math.floor(index / words.length) + 1}`, maps[index % maps.length], kb(100 + ((index * 37) % 900)), new Date(Date.UTC(2026, 11, 10) - index * 86_400_000 / 3).toISOString().slice(0, 10)));
