import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { Checkbox, ModpackDialog } from './dialog';
import type { WorkshopMod } from './workshop-model';

type RowState = 'existing' | 'new' | 'removed' | 'locked' | 'unlocked';
export type SelectionRow = { name: string; selected: boolean; state: RowState; disabled: boolean; conflict: boolean; folder?: string };
export type Resolution = { selectedPbos: string[]; selectedExtensions: string[] };

const lower = (names: string[] | null | undefined) => new Set((names ?? []).map((name) => name.toLowerCase()));

export function buildSelection(
    installedNames: string[] | null | undefined,
    availableNames: string[] | null | undefined,
    lockedNames: string[] | null | undefined,
    conflictNames: string[] | null | undefined,
    folders?: { name: string; folder: string }[] | null
): SelectionRow[] {
    const installed = lower(installedNames);
    const available = lower(availableNames);
    const locked = lower(lockedNames);
    const conflicts = new Set(conflictNames ?? []);
    const folderOf = new Map((folders ?? []).map((item) => [item.name, item.folder]));
    const rows: SelectionRow[] = [];
    for (const name of new Set(availableNames ?? [])) {
        const existing = installed.has(name.toLowerCase());
        const isLocked = !existing && locked.has(name.toLowerCase());
        rows.push({
            name,
            selected: existing,
            state: existing ? 'existing' : isLocked ? 'locked' : 'new',
            disabled: isLocked,
            conflict: conflicts.has(name),
            ...(folderOf.has(name) ? { folder: folderOf.get(name) } : {})
        });
    }
    for (const name of new Set(installedNames ?? [])) {
        if (!available.has(name.toLowerCase())) rows.push({ name, selected: false, state: 'removed', disabled: true, conflict: false });
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name));
}

function Row({ row, onChange }: { row: SelectionRow; onChange: (row: SelectionRow) => void }) {
    return (
        <div className={`qpr${row.conflict ? ' cf' : row.state === 'removed' ? ' dim' : ''}`}>
            <span className="nm" title={row.conflict ? 'PBO is already installed by another mod. Select to overwrite' : row.name}>
                {row.name}
            </span>
            {row.folder !== undefined ? (
                <span className="qbg fo" title={`Not in the mod's addons folder. Found in ${row.folder || 'mod root'}`}>
                    {row.folder || 'mod root'}
                </span>
            ) : null}
            {row.conflict ? <span className="qbg cf">CONFLICT</span> : null}
            {row.state === 'new' ? <span className="qbg nw">NEW</span> : null}
            {row.state === 'locked' ? (
                <button
                    type="button"
                    className="qbg lk"
                    aria-label={`Unlock ${row.name}`}
                    title="Deliberately not installed. Installing it may break the mod. Click to unlock"
                    onClick={() => onChange({ ...row, state: 'unlocked', disabled: false })}
                >
                    <i className="qmi">lock</i>LOCKED
                </button>
            ) : null}
            {row.state === 'unlocked' ? (
                <span className="qbg lk" title="Was locked. Leave it unticked to lock it again">
                    <i className="qmi">lock_open</i>UNLOCKED
                </span>
            ) : null}
            {row.state === 'removed' ? <span className="qbg rm">REMOVED</span> : null}
            <span className="qck">
                <Checkbox label={row.name} checked={row.selected} disabled={row.disabled} onChange={(selected) => onChange({ ...row, selected })} />
            </span>
        </div>
    );
}

export function InterventionDialog({ mod, pending, onClose, onResolve }: { mod: WorkshopMod; pending: boolean; onClose: () => void; onResolve: (resolution: Resolution) => void }) {
    const [pbos, setPbos] = useState(() => buildSelection(mod.pbos, mod.availablePbos, mod.lockedPbos, mod.conflictPbos, mod.availablePboFolders));
    const [extensions, setExtensions] = useState(() => buildSelection(mod.extensions, mod.availableExtensions, mod.lockedExtensions, []));
    const [onExtensions, setOnExtensions] = useState(pbos.length === 0);
    const rows = onExtensions ? extensions : pbos;
    const setRows = onExtensions ? setExtensions : setPbos;
    const last = onExtensions || extensions.length === 0;
    const valid = pbos.some((row) => row.selected) || extensions.some((row) => row.selected);
    const names = (list: SelectionRow[]) => list.filter((row) => row.selected).map((row) => row.name);
    const submit = () => onResolve({ selectedPbos: names(pbos), selectedExtensions: names(extensions) });
    return (
        <ModpackDialog
            title={onExtensions ? 'Select extensions to install' : 'Select PBOs to install'}
            icon="checklist"
            tone="amber"
            description={`${mod.name} changed. Choose which files to install`}
            onClose={onClose}
            footer={
                <div className="qft sp">
                    {onExtensions && pbos.length ? (
                        <button type="button" className="qb s" onClick={() => setOnExtensions(false)}>
                            Back
                        </button>
                    ) : null}
                    <button type="button" className="qb s" onClick={() => setRows(rows.map((row) => (row.disabled ? row : { ...row, selected: true })))}>
                        Select all
                    </button>
                    <button type="button" className="qb s push" onClick={onClose}>
                        Cancel
                    </button>
                    {last ? (
                        <BusyButton busy={pending} type="button" className="qb p" disabled={!valid} onClick={submit}>
                            Submit
                        </BusyButton>
                    ) : (
                        <button type="button" className="qb p" onClick={() => setOnExtensions(true)}>
                            Next
                        </button>
                    )}
                </div>
            }
        >
            <div className="qfm">
                <div className="qpb">
                    {rows.map((row) => (
                        <Row row={row} key={row.name} onChange={(next) => setRows(rows.map((item) => (item.name === next.name ? next : item)))} />
                    ))}
                </div>
                <span className="qhint">CONFLICT means another mod already installs this PBO. Tick it to overwrite. LOCKED was left out on purpose. Click it to unlock</span>
            </div>
        </ModpackDialog>
    );
}
