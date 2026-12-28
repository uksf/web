import { Chevron, Expand } from '../../../ui/expand';
import { useState } from 'react';
import { Select } from '../../../ui/select';
import { ChipPicker, Checkbox, type PickOption } from './chip-picker';
import type { DocumentPermission } from './info-api';

export type PermissionValue = DocumentPermission & { inherit: boolean };

const filled = (permission: DocumentPermission | null | undefined): permission is DocumentPermission => !!permission && (permission.members.length > 0 || permission.units.length > 0 || !!permission.rank?.trim());

const empty = (): PermissionValue => ({ members: [], units: [], rank: '', expandToSubUnits: true, inherit: false });

export function initialPermission(initial: DocumentPermission | null | undefined, inherited: DocumentPermission | null | undefined): PermissionValue {
    if (filled(initial)) return { ...initial, rank: initial.rank ?? '', inherit: false };
    if (filled(inherited)) return { ...inherited, rank: inherited.rank ?? '', inherit: true };
    return empty();
}

export function permissionRequest(value: PermissionValue): DocumentPermission {
    if (value.inherit) return { members: [], units: [], rank: '', expandToSubUnits: true };
    return { members: value.members, units: value.units, rank: value.rank, expandToSubUnits: value.expandToSubUnits };
}

export type PermissionOptions = { members: PickOption[]; units: PickOption[]; ranks: PickOption[] };

export function PermissionPanel({ title, value, initial, inherited, options, open: startOpen,
    onChange }: {
    title: string;
    value: PermissionValue;
    initial: DocumentPermission | null | undefined;
    inherited: DocumentPermission | null | undefined;
    options: PermissionOptions;
    open: boolean;
    onChange: (value: PermissionValue) => void;
}) {
    const [open, setOpen] = useState(startOpen);
    const [custom, setCustom] = useState<PermissionValue | null>(null);
    const toggleInherit = (inherit: boolean) => {
        if (inherit) {
            setCustom(value);
            onChange(initialPermission(null, inherited));
            return;
        }
        setOpen(true);
        onChange(custom ? { ...custom, inherit: false } : filled(initial) ? initialPermission(initial, null) : empty());
    };
    const locked = value.inherit;
    const change = (next: Partial<PermissionValue>) => { if (!locked) onChange({ ...value, ...next }); };
    return <div className="pp">
                <button type="button" className="ph2" aria-expanded={open} onClick={() => setOpen(!open)}><b>{title}</b>{value.inherit && !open ? <span>Inherited from parent</span> : null}<span className="f" />
            <Chevron open={open} /></button>
        <Expand open={open} className="ppx">{filled(inherited) ? <Checkbox label="Inherit from parent" checked={value.inherit} onChange={toggleInherit} /> : null}
        <div className={`pgrid${locked ? ' off2' : ''}`} aria-disabled={locked}>
            <div className="cfs">
                                <div className="cf"><label>Minimum rank</label>
                    <Select label="Select minimum rank" options={[{ value: '', label: 'No minimum rank' }, ...options.ranks]} value={value.rank} onChange={rank => change({ rank })} className="inp2">
                    <span className={value.rank ? 'v' : ''}>{value.rank || 'Select minimum rank'}</span><span className="f" /><i className="mi">expand_more</i></Select></div>
                <ChipPicker label="Units" placeholder="Select units" options={options.units} selected={value.units} onChange={units => change({ units })} />
                <Checkbox label="Expand to sub-units" checked={value.expandToSubUnits} onChange={expandToSubUnits => change({ expandToSubUnits })} />
            </div>
            <div className="cfs"><ChipPicker label="Members" placeholder="Select members" options={options.members} selected={value.members} onChange={members => change({ members })} /></div>
        </div></Expand>
    </div>;
}
