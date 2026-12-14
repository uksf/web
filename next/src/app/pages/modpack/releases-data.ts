import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import type { GameDataExport, GameDataFile, Release } from './types';

export const releasesPath = '/modpack/releases';

export function patchRelease(releases: Release[] | undefined, release: Release): Release[] {
    const list = [...(releases ?? [])];
    const index = list.findIndex(item => item.version === release.version);
    if (index === -1) list.unshift(release);
    else list.splice(index, 1, release);
    return list;
}

export function useReleases(onIncoming?: (release: Release) => void) {
    const query = useApiQuery<Release[]>(releasesPath);
    const setData = useSetApiData();
    useHub('modpack', {
        ReceiveRelease: (...args: unknown[]) => {
            const release = args[0] as Release;
            setData<Release[]>(releasesPath, current => patchRelease(current, release));
            onIncoming?.(release);
        }
    }, () => void query.refetch());
    return query;
}

export function useGameData(admin: boolean) {
    return useApiQuery<GameDataExport[]>(admin ? '/modpack/gamedata' : null);
}

const fileNames: Record<GameDataFile, (version: string) => string> = {
    config: version => `config_${version}.cpp`,
    'cba-settings': version => `cba_settings_${version}.sqf`,
    'cba-settings-reference': version => `cba_settings_reference_${version}.json`
};

export function useDownload() {
    const { api, session, messages } = useCore();
    return async (version: string, file: GameDataFile) => {
        const response = await fetch(`${api.apiUrl}/modpack/gamedata/${encodeURIComponent(version)}/${file}`, { headers: session.token ? { Authorization: `Bearer ${session.token}` } : {} }).catch(() => null);
        if (!response?.ok) { messages.show('The file could not be downloaded'); return; }
        const url = URL.createObjectURL(await response.blob());
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileNames[file](version);
        anchor.click();
        URL.revokeObjectURL(url);
    };
}

export function nextVersions(previous: string): { version: string; label: string }[] {
    const [major, minor, patch] = previous.split('.').map(part => parseInt(part, 10));
    return [{ version: `${major + 1}.0.0`, label: 'Major' }, { version: `${major}.${minor + 1}.0`, label: 'Minor' }, { version: `${major}.${minor}.${patch + 1}`, label: 'Patch' }];
}

export function toEditable(changelog: string): string {
    return changelog.replace(/<br>/g, '');
}

export function fromEditable(text: string): string {
    return text.split('\n').map(line => line.startsWith('  ') && !line.match(/( {2,})-/) ? `<br>${line}` : line).join('\n');
}
