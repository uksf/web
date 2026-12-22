import { useState, type ReactNode } from 'react';
import type { ApiClient } from '../../../core/api';
import type { Unit } from './types';
import { checkFailure, checkReady, useCheck } from './use-check';

export type UnitDraft = { name: string; shortname: string; parent: string; branch: number; teamspeakGroup: string; discordRoleId: string; callsign: string; icon: string; preferShortname: boolean };
export type TextField = 'name' | 'shortname' | 'callsign' | 'icon' | 'teamspeakGroup' | 'discordRoleId';

export const branches = [{ value: '0', label: 'Combat' }, { value: '1', label: 'Auxiliary' }, { value: '2', label: 'Secondary' }];

const required: Partial<Record<TextField, string>> = { name: 'Name is required', shortname: 'Short name is required' };
const taken: Partial<Record<TextField, string>> = { name: 'That name is already in use', shortname: 'That name is already in use', teamspeakGroup: 'That TeamSpeak ID is already in use', discordRoleId: 'That Discord ID is already in use', callsign: 'That callsign is already in use' };

export function draftOf(unit: Unit): UnitDraft {
    return { name: unit.name ?? '', shortname: unit.shortname ?? '', parent: unit.parent ?? '', branch: unit.branch ?? 0, teamspeakGroup: unit.teamspeakGroup ?? '', discordRoleId: unit.discordRoleId ?? '', callsign: unit.callsign ?? '', icon: unit.icon ?? '', preferShortname: Boolean(unit.preferShortname) };
}

export function parentOptions(units: Unit[], branch: number, editing?: Unit) {
    const excluded = new Set(editing ? [editing.id] : []);
    let previousSize = -1;
    while (previousSize !== excluded.size) {
        previousSize = excluded.size;
        units.forEach(unit => { if (excluded.has(unit.parent)) excluded.add(unit.id); });
    }
    return units.filter(unit => unit.branch === branch && !excluded.has(unit.id)).map(unit => ({ value: unit.id, label: unit.name }));
}

const exists = (ignoreId?: string) => (api: ApiClient, value: string) => api.request<boolean>('GET', `/units/exists/${encodeURIComponent(value)}${ignoreId ? `?id=${ignoreId}` : ''}`);

export function useUnitDraft(initial: UnitDraft, units: Unit[], editing?: Unit) {
    const [draft, setDraft] = useState(initial);
    const [savedParent, setSavedParent] = useState(initial.parent);
    if (editing && savedParent !== initial.parent) {
        setSavedParent(initial.parent);
        setDraft({ ...draft, parent: initial.parent, branch: initial.branch });
    }
    const [touched, setTouched] = useState<TextField[]>([]);
    const check = exists(editing?.id);
    const results = {
        name: useCheck(draft.name, draft.name !== initial.name, check),
        shortname: useCheck(draft.shortname, draft.shortname !== initial.shortname, check),
        teamspeakGroup: useCheck(draft.teamspeakGroup, draft.teamspeakGroup !== initial.teamspeakGroup, check),
        discordRoleId: useCheck(draft.discordRoleId, draft.discordRoleId !== initial.discordRoleId, check),
        callsign: useCheck(draft.callsign, draft.callsign !== initial.callsign, check)
    };
    const error = (field: TextField): ReactNode => {
        if (required[field] && touched.includes(field) && !draft[field].trim()) return required[field] ?? null;
        if (field === 'icon') return null;
        const result = results[field];
        return checkFailure(result) ?? (result.status === 'success' && result.value ? taken[field] ?? null : null);
    };
    const fields: TextField[] = ['name', 'shortname', 'callsign', 'icon', 'teamspeakGroup', 'discordRoleId'];
    const changed = JSON.stringify(draft) !== JSON.stringify(initial);
    const valid = changed && Boolean(draft.name.trim() && draft.shortname.trim() && draft.parent) && Object.values(results).every(checkReady) && fields.every(field => !error(field));
    const setText = (field: TextField, value: string) => { setDraft(current => ({ ...current, [field]: value })); setTouched(current => current.includes(field) ? current : [...current, field]); };
    const setBranch = (branch: number) => setDraft(current => ({ ...current, branch, parent: parentOptions(units, branch, editing)[0]?.value ?? '' }));
    const setParent = (parent: string) => setDraft(current => ({ ...current, parent }));
    const togglePrefer = () => setDraft(current => ({ ...current, preferShortname: !current.preferShortname }));
    return { draft, error, valid, setText, setBranch, setParent, togglePrefer };
}
