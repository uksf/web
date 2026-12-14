export const versions = [
    ['5.24.3', 'Draft'], ['5.24.2', '24 Oct'], ['5.24.1', '17 Oct'], ['5.24.0', '10 Oct'],
    ['5.23.15', '26 Sep'], ['5.23.14', '19 Sep'], ['5.23.13', '12 Sep'], ['5.23.12', '5 Sep'],
    ['5.23.11', '29 Aug'], ['5.23.10', '22 Aug'], ['5.23.9', '15 Aug'], ['5.23.8', '8 Aug'],
    ['5.23.7', '1 Aug'], ['5.23.6', '25 Jul'],
];

export const releaseNotes = [
    ['Added', ['Buildings - Breakable windows on remaining CUP and A2 buildings', 'Medical - Tourniquet timer shown on the casualty card']],
    ['Changed', ['Persistence - Mission vehicles only saved once someone moves them', 'Persistence - Less stutter while saving', 'Typhoon - Proper flight physics, real wheels and brakes', 'Typhoon - HUD matches HMD, changed to knots and feet', 'Typhoon - New textures']],
    ['Fixed', ['ACE - Arsenal error when filling the left panel', 'ACE - Dragging dropped when started with weapon holstered', 'Apache - HUD rocket cross', 'Crashes - Titan Compact and a handful of vehicles crashing the game', 'F-35 - Reheat thrust tied to FPS', 'Factions - AUG, Spetsnaz, EUG and CDF units spawning with broken loadouts', "General - Big clean-up of other mods' broken configs, far fewer errors and popups", 'Persistence - Duplicated objects, spare parts and wandering attachments on reload', 'Persistence - Saves lost when the server stops or restarts', 'Static MGs - Phantom empty second seat', 'Stats - Last stats of the mission lost at end and restart', 'Vehicles - Hundreds of dead animations on mod vehicles, gauges, gear and muzzle flashes', 'Weapons - ASRAAM and AIM-9L seekers', 'Weapons - CRV7 PG porpoising off the rail']],
    ['Updated', ['BackpackOnChest - Redux', 'EW Drone Jammer', 'MCC - Core']],
] as const;
