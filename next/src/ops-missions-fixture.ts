import type { MenuItem, Status } from './ops-missions-bits';
import type { MissionPage } from './ops-missions-mission';
import { ironWake3Warno } from './ops-missions-warno';

export type CampaignRow = { name: string; map: string; status: Status; dates: string; summary: string; href?: string };
export type MissionLine = { name: string; date: string; played: boolean };
export type OperationCard = { name: string; status: Status; dates: string; brief: string; summary?: string; missions: MissionLine[]; current?: boolean };
export type IntelRow = { title: string; added: string; tag?: string };
export type Campaign = { name: string; map: string; status: Status; dates: string; counts: string; brief: string; range: string; operations: OperationCard[]; intel: IntelRow[] };

export const campaignRows: { group: string; rows: CampaignRow[] }[] = [
    { group: 'Current', rows: [{ name: 'Kestrel Ridge', map: 'Chernarus', status: 'Current', dates: 'Oct – Dec 2026', summary: '7 played · 5 to come', href: 'Ops-01-Campaigns.dc.html' }] },
    { group: 'Upcoming', rows: [{ name: 'Saltmarsh', map: 'Altis', status: 'Upcoming', dates: 'From Jan 2027', summary: '1 operations · 2 missions' }] },
    { group: 'Past', rows: [
        { name: 'Hollow Crown', map: 'Takistan', status: 'Past', dates: 'Jun – Sep 2026', summary: '4 operations · 13 missions', href: 'Ops-36-Campaign-past.dc.html' },
        { name: 'Dry Season', map: 'Malden', status: 'Past', dates: 'Mar – May 2026', summary: '3 operations · 9 missions' },
    ] },
];

const sat = (name: string, dates: string[], played: boolean) => dates.map((date, index) => ({ name: `${name} ${dates.length - index}`, date: `Sat ${date}`, played }));

export const kestrel: Campaign = {
    name: 'Kestrel Ridge', map: 'Chernarus', status: 'Current', dates: 'Oct – Dec 2026', counts: '5 operations · 12 missions', range: '1 – 3 of 5',
    brief: 'Support the partner force counter-offensive to retake the Kestrel valley and the ridge line to its north. Strike Element leads each operation. Air Troop provides insertion and casevac.',
    operations: [
        { name: 'Silent Ford', status: 'Upcoming', dates: 'From 16 Jan', brief: 'Hold the pass at Silent Ford through the thaw.', missions: [] },
        { name: 'Grey Heron', status: 'Upcoming', dates: '19 Dec – 2 Jan', brief: 'Push north over the ridge and hold the pass before the snow closes it. Strike Element clears the villages on the north slope, Air Troop moves the mortars up to the saddle, and Boat Troop keeps the reservoir open for resupply until the partner force takes over the line.', summary: '2 to come', missions: sat('Grey Heron', ['2 Jan', '19 Dec'], false) },
        { name: 'Iron Wake', status: 'Current', current: true, dates: '28 Nov – 12 Dec', brief: 'Clear the Kestrel valley road from Hill 214 to the Pobeda dam so the partner force can move north before the winter.', summary: '2 played · 1 to come', missions: [{ name: 'Iron Wake 3', date: 'Sat 12 Dec', played: false }, ...sat('Iron Wake', ['5 Dec', '28 Nov'], true)] },
        { name: 'Long Reach', status: 'Past', dates: '10 – 24 Oct', brief: 'Secure the southern approach to the valley and the bridge at Gorka.', summary: '3 played', missions: sat('Long Reach', ['24 Oct', '17 Oct', '10 Oct'], true) },
        { name: 'First Light', status: 'Past', dates: '26 Sep – 3 Oct', brief: 'Insert into the Kestrel valley and set up FOB Kestrel.', summary: '2 played', missions: sat('First Light', ['3 Oct', '26 Sep'], true) },
    ],
    intel: [{ title: 'Area study: Kestrel valley', added: 'Added 2 Oct', tag: 'Campaign' }, { title: 'Enemy ORBAT estimate', added: 'Added 30 Nov', tag: 'Campaign' }, { title: 'Iron Wake concept of operations', added: 'Added 24 Nov', tag: 'Iron Wake' }],
};

export const hollowCrown: Campaign = {
    name: 'Hollow Crown', map: 'Takistan', status: 'Past', dates: 'Jun – Sep 2026', counts: '4 operations · 13 missions', range: '1 – 3 of 4',
    brief: 'Support the Takistani government against the insurgency in the north and secure the border crossings before the elections.',
    operations: [
        { name: 'Crown Fall', status: 'Past', dates: '29 Aug – 19 Sep', brief: 'Take the airfield at Rasman and hold it for the relief column.', summary: '4 played', missions: sat('Crown Fall', ['19 Sep', '12 Sep', '5 Sep', '29 Aug'], true) },
        { name: 'Dust Line', status: 'Past', dates: '1 – 22 Aug', brief: 'Clear the road from Garmsar to the border crossing.', summary: '4 played', missions: sat('Dust Line', ['22 Aug', '15 Aug', '8 Aug', '1 Aug'], true) },
        { name: 'Long Night', status: 'Past', dates: '4 – 25 Jul', brief: 'Night raids on the weapons caches in the Shamali valley.', summary: '3 played', missions: sat('Long Night', ['18 Jul', '11 Jul', '4 Jul'], true) },
        { name: 'First Step', status: 'Past', dates: '6 – 27 Jun', brief: 'Insert into Takistan and set up the forward base at Loy Manara.', summary: '2 played', missions: sat('First Step', ['27 Jun', '6 Jun'], true) },
    ],
    intel: [{ title: 'Area study: Takistan north', added: 'Added 1 Jun', tag: 'Campaign' }, { title: 'Border crossing survey', added: 'Added 20 Jul', tag: 'Campaign' }],
};

export type MissionCard = { name: string; status: Status; when: string; map: string; server?: string; brief?: string };
export type Operation = { name: string; status: Status; dates: string; count: string; summary: string; brief: string; range: string; missions: MissionCard[]; intel: IntelRow[] };

export const ironWake: Operation = {
    name: 'Iron Wake', status: 'Current', dates: '28 Nov – 26 Dec', count: '5 missions', summary: '2 played · 3 to come', range: '1 – 3 of 5',
    brief: 'Clear the Kestrel valley road from Hill 214 to the Pobeda dam so the partner force can move north before the winter.',
    missions: [
        { name: 'Iron Wake 5', status: 'Scheduled', when: 'Sat 26 Dec, 19:00', map: 'Chernarus' },
        { name: 'Iron Wake 4', status: 'Scheduled', when: 'Sat 19 Dec, 19:00', map: 'Chernarus', brief: 'Hold the dam through the night against the expected counter-attack from Gorka, then clear the three villages on the east bank one at a time with Boat Troop screening the water. Expect IEDs on every approach road and snipers in the pump house.' },
        { name: 'Iron Wake 3', status: 'Next', when: 'Sat 12 Dec, 19:00', map: 'Chernarus', server: 'Main', brief: 'Strike Element clears Objective Anvil at the Pobeda dam by 22:00.' },
        { name: 'Iron Wake 2', status: 'Complete', when: 'Sat 5 Dec, 19:00', map: 'Chernarus', server: 'Main', brief: 'Clear the villages along the valley road from Hill 214 to Pobeda.' },
        { name: 'Iron Wake 1', status: 'Complete', when: 'Sat 28 Nov, 19:00', map: 'Chernarus', server: 'Main', brief: 'Seize Hill 214 at first light and hold it for the partner force.' },
    ],
    intel: [{ title: 'Iron Wake concept of operations', added: 'Added 24 Nov' }],
};

const missionIntel: IntelRow[] = [{ title: 'Objective Anvil target pack', added: 'Added 8 Dec' }, { title: 'LZ Wren approach photos', added: 'Added 9 Dec' }];

export const ironWake3: MissionPage = {
    name: 'Iron Wake 3', status: 'Scheduled', tone: 'Next', when: 'Sat 12 Dec, 19:00', server: 'Main', map: 'Chernarus', file: 'kr_iron_wake_3.Chernarus.pbo',
    timing: ['schedule', 'Launches by itself at 19:00'], updated: 'Updated 9 Dec by Maj.Reid.A', warno: ironWake3Warno, intel: missionIntel,
};

export const ironWake2: MissionPage = {
    name: 'Iron Wake 2', status: 'Complete', when: 'Sat 5 Dec, 19:00', server: 'Main', map: 'Chernarus', file: 'kr_iron_wake_2.Chernarus.pbo',
    timing: ['timer', 'Played for 2 h 10 min'], played: true, updated: 'Updated 3 Dec by Maj.Reid.A', warno: ironWake3Warno.slice(0, 8), intel: missionIntel,
};

export const ironWake5: MissionPage = { name: 'Iron Wake 5', status: 'Scheduled', when: 'Sat 26 Dec, 19:00', server: 'Main', map: 'Chernarus', intel: missionIntel };

const operationLink = 'Ops-05-Operation.dc.html';
const missionLink = 'Ops-08-Mission.dc.html';

export const operationMenu: MenuItem[] = [
    { name: 'Silent Ford', detail: 'From 16 Jan · No missions', status: 'Upcoming', href: operationLink },
    { name: 'Grey Heron', detail: '19 Dec – 2 Jan · 2 missions', status: 'Upcoming', href: operationLink },
    { name: 'Iron Wake', detail: '28 Nov – 12 Dec · 3 missions', status: 'Current', on: true, href: operationLink },
    { name: 'Long Reach', detail: '10 – 24 Oct · 3 missions', status: 'Past', href: operationLink },
    { name: 'First Light', detail: '26 Sep – 3 Oct · 2 missions', status: 'Past', href: operationLink },
];

export const missionMenu: MenuItem[] = [
    { name: 'Iron Wake 5', detail: 'Sat 26 Dec, 19:00', status: 'Scheduled', href: missionLink },
    { name: 'Iron Wake 4', detail: 'Sat 19 Dec, 19:00', status: 'Scheduled', href: missionLink },
    { name: 'Iron Wake 3', detail: 'Sat 12 Dec, 19:00', status: 'Next', on: true, href: missionLink },
    { name: 'Iron Wake 2', detail: 'Sat 5 Dec, 19:00', status: 'Complete', href: missionLink },
    { name: 'Iron Wake 1', detail: 'Sat 28 Nov, 19:00', status: 'Complete', href: missionLink },
];
