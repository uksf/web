import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { apiKey, settleAccountWrite, useApiMutation, useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, PageLoading, QueryView } from '../../states';
import { CommandFrame } from './command-frame';
import { ConfirmDialog } from './confirm-dialog';
import { useDelete, useIsAdmin, useShowError } from './data';
import type { Unit, UnitTree } from './types';
import { UnitEditor } from './unit-editor';
import { draftOf, parentOptions, type UnitDraft } from './unit-form';
import { flattenTree, type FlatUnit, type UnitMove } from './unit-tree';
import { UnitTreeView } from './unit-tree-view';

const tabs = [['combat', 'Combat', 'combatNodes'], ['auxiliary', 'Auxiliary', 'auxiliaryNodes'], ['secondary', 'Secondary', 'secondaryNodes']] as const;

export function UnitsPage() {
    const tree = useApiQuery<UnitTree>('/units/tree');
    const all = useApiQuery<Unit[]>('/units');
    return <CommandFrame><QueryView query={tree} failed="Units did not load">{data =>
        <QueryView query={all} failed="Unit list did not load">{units => units.length
            ? <Units tree={data} units={units} refetch={() => { void tree.refetch(); void all.refetch(); }} />
            : <PageFailed title="No units are available" detail="The unit list is empty" onRetry={() => all.refetch()} />}
        </QueryView>}
    </QueryView></CommandFrame>;
}

function useUnitMove() {
    const { api } = useCore();
    const client = useQueryClient();
    return useMutation<unknown, ApiError, UnitMove>({
        mutationFn: async move => {
            const path = `/units/${move.unitId}`;
            if (move.sameParent) await api.request('PATCH', `${path}/order`, { index: move.index });
            else await api.request('PATCH', `${path}/parent`, { index: move.index, parentId: move.parentId });
            const queryKey = apiKey(path);
            client.setQueryData<Unit>(queryKey, unit => unit && { ...unit, parent: move.parentId, order: move.index });
            await settleAccountWrite(client, 'PATCH', path);
        }
    });
}

function deleteConfirmation(unit: Unit) {
    const members = (unit.unitMembers ?? []).filter(member => !member.isAttachedMedic).map(member => member.name);
    const medics = (unit.unitMembers ?? []).filter(member => member.isAttachedMedic).map(member => member.name);
    const summary = members.length ? `${members.length} ${members.length === 1 ? 'member moves' : 'members move'} to Reserves` : 'No members are in this unit';
    return {
        title: `Delete ${unit.name}`, summary, detail: members.length ? 'Each one gets a notification' : undefined, members,
        secondarySummary: medics.length ? `${medics.length} medic ${medics.length === 1 ? 'attachment ends' : 'attachments end'}` : undefined, secondaryMembers: medics, action: 'Delete unit'
    };
}

function Units({ tree, units, refetch }: { tree: UnitTree; units: Unit[]; refetch: () => void }) {
    const client = useQueryClient();
    const admin = useIsAdmin();
    const phone = usePhone();
    const showError = useShowError();
    const [params, setParams] = useSearchParams();
    const [deleting, setDeleting] = useState<Unit | null>(null);
    const tab = tabs.find(([key]) => key === params.get('branch')) ?? tabs[0];
    const flat = flattenTree(tree[tab[2]] ?? []);
    const selectedId = params.get('unit');
    const creating = selectedId === 'new';
    const detail = useApiQuery<Unit>(selectedId && !creating ? `/units/${selectedId}` : null);
    const create = useApiMutation<UnitDraft>('POST', '/units');
    const edit = useApiMutation<Unit>('PUT', unit => `/units/${unit.id}`);
    const remove = useDelete(id => `/units/${id}`);
    const move = useUnitMove();
    const saving = create.isPending || edit.isPending;
    const pending = saving || move.isPending;
    const update = (changes: Record<string, string | null>) => setParams(current => {
        const next = new URLSearchParams(current);
        Object.entries(changes).forEach(([key, value]) => value === null ? next.delete(key) : next.set(key, value));
        return next;
    }, { replace: true });
    const close = () => update({ unit: null });
    const done = close;
    const submit = (draft: UnitDraft) => {
        if (creating) { create.mutate(draft, { onSuccess: done, onError: showError }); return; }
        if (!detail.data) return;
        const unit: Unit = { ...detail.data, ...draft };
        delete unit.unitMembers;
        delete unit.parentName;
        edit.mutate(unit, { onSuccess: () => { done(); client.removeQueries({ queryKey: apiKey(`/units/${unit.id}`) }); }, onError: showError });
    };
    const select = (unit: FlatUnit) => update({ unit: unit.node.id });
    const onMove = (next: UnitMove) => move.mutate(next, { onError: error => { showError(error); refetch(); } });
    const newDraft: UnitDraft = { name: '', shortname: '', parent: parentOptions(units, tabs.indexOf(tab))[0]?.value ?? '', branch: tabs.indexOf(tab), teamspeakGroup: '', discordRoleId: '', callsign: '', icon: '', preferShortname: false };
    const path = flat.find(unit => unit.node.id === selectedId)?.path ?? [];
    const editor = () => {
        if (creating) return <UnitEditor key={`new-${tab[0]}`} initial={newDraft} units={units} path={[]} pending={pending} saving={saving} phone={phone} onSubmit={submit} onCancel={close} onDelete={close} />;
        if (detail.isPending || (detail.isStale && detail.isFetching)) return <div className="pn u7p"><PageLoading panel /></div>;
        if (detail.isError) return <div className="pn u7p"><PageFailed title="That unit did not load" onRetry={() => detail.refetch()} /></div>;
        return <UnitEditor key={detail.data.id} initial={draftOf(detail.data)} units={units} editing={detail.data} path={path} pending={pending} saving={saving} phone={phone} onSubmit={submit} onCancel={close} onDelete={() => setDeleting(detail.data)} />;
    };
    const hint = <div className="pn u7p"><div className="u7hint"><i className="mi">account_tree</i><b>Select a unit to edit it</b>{admin ? <span>Admins drag a unit by its handle to move it</span> : null}</div></div>;
    const segments = <span className="m6seg" role="tablist" aria-label="Unit branch">{tabs.map(([key, label]) => <button type="button" role="tab" aria-selected={tab[0] === key} key={key} className={tab[0] === key ? 'on' : ''} onClick={() => update({ branch: key === 'combat' ? null : key, unit: null })}>{label}</button>)}</span>;
    const addButton = <button type="button" className="gd" onClick={() => update({ unit: 'new' })}><i className="mi">add</i>Add unit</button>;
    const treeView = <UnitTreeView units={flat} selected={selectedId} canDrag={admin && !pending} phone={phone} onSelect={select} onMove={onMove} />;
    const closeDelete = (id: string) => setDeleting(current => current?.id === id ? null : current);
    const confirm = deleting ? <ConfirmDialog confirmation={deleteConfirmation(deleting)} pending={remove.isPending} spin={remove.isPending && remove.variables === deleting.id} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => { closeDelete(deleting.id); done(); }, onError: error => { closeDelete(deleting.id); showError(error); } })} /> : null;
    if (phone) return <div className="u7 u7m" data-testid="units">{segments}{treeView}{addButton}{selectedId ? editor() : null}{confirm}</div>;
    return <div className="u7" data-testid="units">
        <div className="u7tb">{segments}<span className="f" />{addButton}</div>
        <div className="u7split">{treeView}{selectedId ? editor() : hint}</div>
        {confirm}
    </div>;
}
