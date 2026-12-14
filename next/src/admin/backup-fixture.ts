export type Folder = [name: string, children?: Folder[]];

export const backupRuns = [26, 25, 24, 23, 22].map((day, index) => [
    `${day} Oct 2026, 03:59`,
    `uksf-backup-202610${day}-025959.zip.enc`,
    `${[981, 979, 976, 966, 965][index]} files`,
    `1,67${6 - index}.1 MB`,
]);

export const backupTree: Folder[] = [
    ['B:\\'],
    ['C:\\', [['Server', [['Arma', [['configs'], ['Profiles'], ['mpmissions']]], ['Nginx']]], ['Users']]],
    ['D:\\'], ['E:\\'], ['F:\\'], ['G:\\'], ['H:\\'], ['T:\\'],
];

export type BackupEntry = { path: string; rules?: { keep: boolean; patterns: string[] } };

export const backupEntries: BackupEntry[] = [
    { path: 'C:\\Server\\Arma\\configs' },
    { path: 'C:\\Server\\Arma\\Profiles', rules: { keep: true, patterns: ['*.Arma3Profile', '*.vars'] } },
    { path: 'C:\\Server\\Nginx', rules: { keep: false, patterns: ['html\\', 'logs\\', 'temp\\'] } },
];
