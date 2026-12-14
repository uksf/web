export type WarnoBlock = ['h3' | 'h5' | 'p' | 'map', string] | ['ul', string[]] | ['table', string[][]];

export const ironWake3Warno: WarnoBlock[] = [
    ['h3', '1. Situation'],
    ['h5', 'a. Enemy forces'],
    ['p', 'Enemy forces withdrew from Hill 214 after Iron Wake 2. About two platoons now hold prepared positions at the Pobeda dam (Objective Anvil). They have a BMP-2 section on the east bank and a ZU-23 on the dam roadway that covers the reservoir.'],
    ['ul', ['Most likely: they defend the dam from the east bank and withdraw north over the ridge when pressed.', 'Most dangerous: they counter-attack from Gorka with the BMP section while we are on the dam.', 'Expect IEDs on the valley road south of the dam. Expect snipers in the pump house.']],
    ['h5', 'b. Friendly forces'],
    ['p', 'The partner force holds Hill 214 and waits for the road to open. Mortars are at FOB Kestrel with 60 rounds. One Wildcat is on call for casevac from 20:00.'],
    ['h5', 'c. Civilians'],
    ['p', 'Pobeda village is about half occupied. Do not fire into the village without positive identification. The church is a protected site.'],
    ['h3', '2. Mission'],
    ['p', 'Strike Element is to clear Objective Anvil by 22:00 to open the valley road for the partner force.'],
    ['h3', '3. Execution'],
    ['map', 'Map: LZ Wren, the form-up point and Objective Anvil'],
    ['h5', 'a. Concept of operations'],
    ['p', 'Air Troop inserts both troops at LZ Wren, 2 km west of the dam. The element moves on foot to a form-up point in the treeline, then clears the west bank before it crosses the dam. Boat Troop screens the reservoir and blocks the north shore.'],
    ['h5', 'b. Phases'],
    ['ul', ['Phase 1, insertion: Air Troop lifts from FOB Kestrel at 19:45 and lands at LZ Wren.', 'Phase 2, approach: move to the form-up point. Snipers occupy Ghost 1 on the ridge.', 'Phase 3, assault: Mobility Troop gives fire support from the west bank. Strike Element clears the dam from west to east.', 'Phase 4, consolidation: hold the east bank and report road clear to Zero.']],
    ['h5', 'c. Tasks'],
    ['ul', ['Mobility Troop: fire support from the west bank, then cut off the Gorka road.', 'Boat Troop: screen the reservoir, then block the north shore.', 'Snipers: overwatch from Ghost 1. Priority targets are the ZU-23 crew and any officers.', 'Mortars: on call. Smoke for the dam crossing.']],
    ['h3', '4. Service support'],
    ['p', 'Each section carries two AT launchers. The medics carry the casevac kit. The ammunition resupply is at the form-up point.'],
    ['h3', '5. Command and signal'],
    ['ul', ['Command: Lancaster on the platoon net. Zero on the command net.', 'Codewords: ANVIL is objective clear. HAMMER is the call for mortars. WREN is casevac at the LZ.', 'Timings: briefing 19:00, step off 19:30, H-hour 20:15.']],
];

export const anvilTargetPack: WarnoBlock[] = [
    ['h3', 'Objective Anvil'],
    ['p', 'The Pobeda dam carries the only road across the reservoir. The roadway is 180 m long and 6 m wide, with a concrete wall on both sides.'],
    ['map', 'Photo: the dam from the west bank, taken from Ghost 1'],
    ['h5', 'a. Enemy positions'],
    ['ul', ['ZU-23 on the roadway at the east end of the dam.', 'BMP-2 section in the vehicle park behind the pump house.', 'Sniper team on the top floor of the pump house.']],
    ['h5', 'b. Approach'],
    ['p', 'The treeline on the west bank gives cover to 300 m from the dam. The last 300 m is open ground. Use smoke to cross it.'],
    ['h3', 'Grid references'],
    ['table', [['Point', 'Grid', 'Note'], ['LZ Wren', '0412 0877', 'Landing zone'], ['Form-up point', '0461 0869', 'In the treeline'], ['Objective Anvil', '0498 0871', 'West end of the dam']]],
];

export const anvilIntel = { title: 'Objective Anvil target pack', mission: 'Iron Wake 3', added: 'Added 8 Dec', body: anvilTargetPack };

export const ironWake3Draft: WarnoBlock[] = [
    ...ironWake3Warno.slice(0, 6),
    ['h3', 'Callsigns'],
    ['table', [['Element', 'Callsign', 'Task'], ['Strike Element', 'Lancaster', 'Clear Objective Anvil'], ['Air Troop', 'Kestrel', 'Insert at LZ Wren, then casevac'], ['Mortars', 'Chaos', 'Fire support from FOB Kestrel']]],
    ['p', 'Mark the LZ with 1 Orange Smoke. Mark friendly positions with 1 Blue Smoke.'],
];

export const ironWake3PhoneDraft: WarnoBlock[] = [...ironWake3Warno.slice(0, 4), ...ironWake3Draft.slice(6)];
