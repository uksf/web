import { dayMonth } from './status';

export type WorkshopModStatus = 'Installing' | 'InstalledPendingRelease' | 'Installed' | 'Updating' | 'UpdatedPendingRelease' | 'Uninstalling' | 'Uninstalled' | 'UninstalledPendingRelease' | 'Error' | 'InterventionRequired';

export type WorkshopMod = {
    id: string;
    steamId: string;
    name: string;
    status: WorkshopModStatus;
    statusMessage: string;
    errorMessage: string;
    lastUpdatedLocally: string;
    modpackVersionFirstAdded: string | null;
    modpackVersionLastUpdated: string | null;
    rootMod: boolean;
    folderName: string;
    pbos: string[] | null;
    extensions: string[] | null;
    availablePbos: string[] | null;
    availablePboFolders?: { name: string; folder: string }[] | null;
    availableExtensions: string[] | null;
    lockedPbos?: string[] | null;
    lockedExtensions?: string[] | null;
    conflictPbos?: string[] | null;
    updatedDate?: string | null;
};

export type SectionKey = 'needsAttention' | 'inProgress' | 'updatesAvailable' | 'pendingRelease' | 'installed' | 'uninstalled';
export type Section = { key: SectionKey; label: string; colour: string; mods: WorkshopMod[] };

export const sections: Omit<Section, 'mods'>[] = [
    { key: 'needsAttention', label: 'Needs attention', colour: '#ef6b5f' },
    { key: 'inProgress', label: 'In progress', colour: '#e8913a' },
    { key: 'updatesAvailable', label: 'Updates available', colour: '#5aa0f0' },
    { key: 'pendingRelease', label: 'Pending release', colour: '#b59be0' },
    { key: 'installed', label: 'Installed', colour: '#6fb87a' },
    { key: 'uninstalled', label: 'Uninstalled', colour: '#8a8272' }
];

const unsetDate = '0001-01-01T00:00:00.0000000Z';
const validDate = (date: string | null | undefined): date is string => !!date && date !== unsetDate && !date.startsWith('0001-01-01');

export const inProgress = (mod: WorkshopMod) => mod.status === 'Installing' || mod.status === 'Updating' || mod.status === 'Uninstalling';
export const hasError = (mod: WorkshopMod) => mod.status === 'Error';
export const interventionRequired = (mod: WorkshopMod) => mod.status === 'InterventionRequired';
export const hasFilesToSelect = (mod: WorkshopMod) => !!mod.availablePbos?.length || !!mod.availableExtensions?.length;
export const interventionLabel = (mod: WorkshopMod) => hasFilesToSelect(mod) ? 'Select files to install' : 'Resolve intervention';
export const canUninstall = (mod: WorkshopMod) => ['InstalledPendingRelease', 'Installed', 'UpdatedPendingRelease', 'InterventionRequired', 'Error'].includes(mod.status);
export const canDelete = (mod: WorkshopMod) => mod.status === 'Uninstalled';
export const neverReleased = (mod: WorkshopMod) => !mod.modpackVersionFirstAdded;

export function updateAvailable(mod: WorkshopMod): boolean {
    if (hasError(mod) || interventionRequired(mod) || inProgress(mod)) return false;
    return validDate(mod.updatedDate) && validDate(mod.lastUpdatedLocally) && new Date(mod.updatedDate) > new Date(mod.lastUpdatedLocally);
}

export function sectionOf(mod: WorkshopMod): SectionKey {
    if (hasError(mod) || interventionRequired(mod)) return 'needsAttention';
    if (inProgress(mod)) return 'inProgress';
    if (updateAvailable(mod)) return 'updatesAvailable';
    if (mod.status === 'InstalledPendingRelease' || mod.status === 'UpdatedPendingRelease' || mod.status === 'UninstalledPendingRelease') return 'pendingRelease';
    if (mod.status === 'Uninstalled') return 'uninstalled';
    return 'installed';
}

export function groupMods(mods: WorkshopMod[], search: string): Section[] {
    const term = search.trim().toLowerCase();
    const shown = term ? mods.filter(mod => mod.name.toLowerCase().includes(term)) : mods;
    return sections.map(section => ({
        ...section,
        mods: shown.filter(mod => sectionOf(mod) === section.key).sort((a, b) => Number(b.rootMod) - Number(a.rootMod) || a.name.localeCompare(b.name))
    }));
}

export function modDetail(mod: WorkshopMod, key: SectionKey, datesFailed = false): string {
    if (datesFailed && key === 'installed' && mod.status === 'Installed') return 'Update status unknown';
    if (key === 'updatesAvailable' && validDate(mod.updatedDate)) return `Updated on Steam ${dayMonth(mod.updatedDate)}`;
    if (key === 'installed') return [mod.modpackVersionFirstAdded ? `Added with ${mod.modpackVersionFirstAdded}` : '', mod.modpackVersionLastUpdated ? `updated with ${mod.modpackVersionLastUpdated}` : ''].filter(Boolean).join(' · ');
    if (key === 'needsAttention' && interventionRequired(mod) && !mod.statusMessage) return 'Choose which files to install';
    return mod.statusMessage;
}

export const steamUrl = (steamId: string) => `https://steamcommunity.com/sharedfiles/filedetails/?id=${steamId}`;
export const steamPrefix = 'https://steamcommunity.com/sharedfiles/filedetails/?id=';
