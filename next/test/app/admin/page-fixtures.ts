import { variables } from '../../../src/admin/fixture';
import { channels } from '../../../src/admin/channel-fixture';
import { backupEntries } from '../../../src/admin/backup-fixture';
import { london } from './log-fixtures';

export const variableItems = variables.map(([key, item]) => ({ key, item }));

export const channelItems = channels.map((channel, index) => ({ id: `c${index}`, channelId: channel.id, name: channel.name, content: channel.content, messageIds: channel.published ? Array.from({ length: channel.content.split(/^---$/m).length }, (_, at) => `m${index}${at}`) : [], publishedAt: channel.published ? ['2026-11-10T20:00:00Z', '2026-11-02T18:41:00Z'][index] : null }));

export const entries = backupEntries.map((entry, index) => ({ id: `b${index}`, path: entry.path, entryType: 0, recursive: true, enabled: true, includePatterns: entry.rules?.keep ? entry.rules.patterns : [], excludes: entry.rules && !entry.rules.keep ? entry.rules.patterns : [] }));

const mib = 1024 * 1024;
export const runs = [26, 25, 24, 23, 22].map((day, index) => ({ id: `r${day}`, started: london(`2026-10-${day}T03:59:00`), finished: london(`2026-10-${day}T04:10:00`), state: 1, fileCount: [981, 979, 976, 966, 965][index], archiveBytes: (1676.1 - index) * mib, rawBytes: 0, archiveName: `uksf-backup-202610${day}-025959.zip.enc`, driveFileId: `drive${day}`, skips: [], databases: [] }));
export const failedRun = { id: 'r27', started: london('2026-10-27T03:59:00'), state: 2, fileCount: 983, archiveBytes: 1679.4 * mib, rawBytes: 0, archiveName: 'uksf-backup-20261027-025959.zip.enc', error: 'Google Drive upload failed: invalid_grant', skips: [], databases: [] };
export const runningRun = { id: 'r28', started: london('2026-10-28T03:59:00'), state: 0, fileCount: 0, archiveBytes: 0, rawBytes: 0, archiveName: '', skips: [], databases: [] };

const node = (path: string, name: string, hasChildren = true) => ({ name, path, isDirectory: true, hasChildren });
export const tree: Record<string, ReturnType<typeof node>[]> = {
    '': ['B:\\', 'C:\\', 'D:\\', 'E:\\', 'F:\\', 'G:\\', 'H:\\', 'T:\\'].map(drive => node(drive, drive, drive === 'C:\\')),
    'C:\\': [node('C:\\Server', 'Server'), node('C:\\Users', 'Users', false)],
    'C:\\Server': [node('C:\\Server\\Arma', 'Arma'), node('C:\\Server\\Nginx', 'Nginx', false)],
    'C:\\Server\\Arma': [node('C:\\Server\\Arma\\configs', 'configs', false), node('C:\\Server\\Arma\\Profiles', 'Profiles', false), node('C:\\Server\\Arma\\mpmissions', 'mpmissions', false)]
};

export const infrastructure = {
    latest: { latestBuild: '25628655', latestUpdate: '2026-09-30T12:00:00Z' },
    current: { currentBuild: '24672274', currentUpdated: '2026-08-14T12:00:00Z' },
    upToDate: { currentBuild: '25628655', currentUpdated: '2026-09-30T12:00:00Z' },
    installed: { installedVersion: '2.22', installedLastModified: '2026-09-30T12:00:00Z' },
    servers: { servers: [{ name: 'Main', status: { running: true } }, { name: 'Dev', status: { running: true } }, { name: 'Training', status: { running: false } }], instanceCount: 0, missions: [] },
    stopped: { servers: [{ name: 'Main', status: { running: false } }], instanceCount: 0, missions: [] }
};

export const activeAccounts = [{ id: 'acc-wren', displayName: 'Pte.Wren.B' }, { id: 'acc-gallagher', displayName: 'Pte.Gallagher.S' }];
