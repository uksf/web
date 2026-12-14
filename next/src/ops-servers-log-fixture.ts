export type LogKind = 'ms' | 'wn' | 'er' | 'text' | 'persistence' | 'common' | 'npc';
export type LogLine = { n: number; ts: string; kind: LogKind; text: string };

const line = (n: number, ts: string, kind: LogKind, text: string): LogLine => ({ n, ts, kind, text });

export const logLines: LogLine[] = [
    line(1804, '19:42:03', 'ms', 'Mission read from directory.'),
    line(1805, '19:42:05', 'ms', 'Game started.'),
    line(1806, '19:42:07', 'persistence', 'Loaded 312 objects for session kr_iron_wake_3'),
    line(1807, '19:42:07', 'wn', "Warning Message: No entry 'bin\\config.bin/CfgVehicles/uksf_typhoon/Turrets.scope'."),
    line(1808, '19:42:08', 'common', 'Server ready'),
    line(1809, '19:44:31', 'text', 'Player Pte.Ellingham.O connecting.'),
    line(1810, '19:44:33', 'text', 'Player Pte.Ellingham.O connected (id=76561198000000000).'),
    line(1811, '19:45:02', 'text', 'Player LCpl.Moss.T connecting.'),
    line(1812, '19:45:04', 'text', 'Player LCpl.Moss.T connected (id=76561198000000001).'),
    line(1813, '19:47:16', 'npc', 'Voice farid ready for Farid'),
    line(1814, '19:51:12', 'er', 'Error in expression <_vehicle setFuel _fuel> Error position: Error Undefined variable in expression: _fuel'),
    line(1815, '19:51:12', 'er', 'File z\\uksf\\addons\\persistence\\functions\\fnc_loadVehicle.sqf..., line 48'),
    line(1816, '19:52:40', 'persistence', 'Saved 318 objects'),
    line(1817, '19:55:09', 'text', 'Player Cpl.Okafor.D connecting.'),
    line(1818, '19:55:11', 'text', 'Player Cpl.Okafor.D connected (id=76561198000000002).'),
    line(1819, '20:02:44', 'wn', 'Warning: Cleanup player - person 2:1124 not found'),
    line(1820, '20:04:10', 'common', 'Headless client HC1 connected'),
    line(1821, '20:07:31', 'persistence', 'Saved 322 objects'),
    line(1822, '20:11:52', 'text', 'Player Tpr.Vance.R connecting.'),
    line(1823, '20:11:54', 'text', 'Player Tpr.Vance.R connected (id=76561198000000003).'),
    line(1824, '20:15:03', 'er', 'Error in expression <_pos select 2> Error Zero divisor'),
    line(1825, '20:15:03', 'er', 'File z\\uksf\\addons\\common\\functions\\fnc_getHeight.sqf..., line 22'),
    line(1826, '20:22:40', 'persistence', 'Saved 325 objects'),
    line(1827, '20:31:18', 'text', 'Player Sgt.Reyes.M connecting.'),
    line(1828, '20:31:20', 'text', 'Player Sgt.Reyes.M connected (id=76561198000000004).'),
    line(1829, '20:37:40', 'persistence', 'Saved 329 objects'),
];

export const logSearch = { query: 'player', hits: [1702, 1745, 1809, 1827, ...Array.from({ length: 37 }, (_, index) => 1840 + index * 9)], current: 2 };

export type LogMarker = { top: number; kind: 'wn' | 'er' | 'hit' };
export const logMarkers: LogMarker[] = [
    { top: 8, kind: 'wn' }, { top: 21, kind: 'er' }, { top: 22, kind: 'er' }, { top: 38, kind: 'hit' },
    { top: 55, kind: 'er' }, { top: 61, kind: 'wn' }, { top: 74, kind: 'hit' }, { top: 88, kind: 'hit' },
];

export const logSources = ['Main', 'HC1'];
export const tappedLine = 1809;
