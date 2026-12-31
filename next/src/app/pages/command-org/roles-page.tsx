import { BusyButton } from '../../../ui/busy-button';
import { useState, type FormEvent } from 'react';
import { Button } from '../../../ui/button';
import type { ApiClient } from '../../../core/api';
import { useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { CommandFrame } from './command-frame';
import { ConfirmDialog, holdersSummary } from './confirm-dialog';
import { barWidth, holders, useCensus, useDelete, useIsAdmin, useShowError } from './data';
import { Sheet } from './sheet';
import type { Role, RolesDataset } from './types';
import { checkFailure, checkReady, useCheck } from './use-check';
import { useOwnedForm } from './use-owned-form';

const columns = 'minmax(0,1fr) 150px 64px';
const checkRole = (body: Partial<Role>) => (api: ApiClient, value: string) => api.request<Role | null>('POST', `/roles/${encodeURIComponent(value)}`, body);

const sampleRoles: RolesDataset = { roles: rows(12, index => ({ id: String(index), name: words(14, index), order: index })) };

export function RolesPage() {
    const query = useApiQuery<RolesDataset>('/roles');
    return <CommandFrame><QueryView query={query} failed="Roles did not load" sample={sampleRoles}>{data => <Roles roles={data.roles} />}</QueryView></CommandFrame>;
}

function useRoleName(initial: string, editing?: Role) {
    const [name, setName] = useState(initial);
    const taken = useCheck(name, name.trim() !== initial.trim(), checkRole(editing ?? {}));
    const error = checkFailure(taken) ?? (taken.status === 'success' && taken.value ? 'That role is already in use' : null);
    return { name, setName, error, valid: Boolean(name.trim()) && name.trim() !== initial.trim() && checkReady(taken) && !error };
}

function RoleRowForm({ initial, editing, pending, spin, onSubmit, onCancel }: { initial: string; editing?: Role; pending: boolean; spin: boolean; onSubmit: (name: string) => void; onCancel: () => void }) {
    const { name, setName, error, valid } = useRoleName(initial, editing);
    const submit = (event: FormEvent) => { event.preventDefault(); if (valid && !pending) onSubmit(name.trim()); };
    const input = <span className={`ki${error ? ' bad' : ' on'}${!editing && !name ? ' ph' : ''}`}><span><input name="name" aria-label="Role name" aria-invalid={error ? true : undefined} placeholder={editing ? undefined : 'Role name'} value={name} autoFocus onChange={event => setName(event.target.value)} /></span></span>;
    return <form className="kr add top" style={{ gridTemplateColumns: columns }} onSubmit={submit} aria-label={editing ? `Edit ${editing.name}` : 'New role'} onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}>
        {error ? <span className="kib">{input}<span className="ferr" role="alert"><i className="mi">error_outline</i>{error}</span></span> : input}
        <span className="ac wd ctl"><Button busy={pending} spin={spin} type="submit" disabled={!valid}>{editing ? 'Save' : 'Add'}</Button><Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button></span>
    </form>;
}

function RoleSheet({ editing, subtitle, pending, spin, onSubmit, onCancel, onDelete }: { editing?: Role; subtitle?: string; pending: boolean; spin: boolean; onSubmit: (name: string) => void; onCancel: () => void; onDelete?: () => void }) {
    const { name, setName, error, valid } = useRoleName(editing?.name ?? '', editing);
    return <Sheet title={editing ? 'Role' : 'New role'} onBack={onCancel} footer={<><BusyButton busy={pending} spin={spin} type="button" className={`gd wide${valid ? '' : ' off'}`} disabled={!valid} onClick={() => onSubmit(name.trim())}>{editing ? 'Save' : 'Add role'}</BusyButton><button type="button" className="gb wide" onClick={onCancel}>Cancel</button></>}>
        <div className="u7q"><div className="u7p"><div className="r7h"><b>{editing ? editing.name : 'New role'}</b>{subtitle ? <small>{subtitle}</small> : null}</div>
            <div style={{ marginTop: 16 }}><div className="u7g"><div className="cf"><label htmlFor="role-name">Role name</label><div className={`inp2${error ? ' er' : ''}`}><input id="role-name" value={name} placeholder={editing ? undefined : 'Required'} aria-invalid={error ? true : undefined} onChange={event => setName(event.target.value)} /></div>{error ? <span className="u7e" role="alert">{error}</span> : null}</div></div></div>
        </div>{onDelete ? <div style={{ marginTop: 18 }}><button type="button" className="gx" onClick={onDelete}><i className="mi">delete_outline</i>Delete role</button></div> : null}</div>
    </Sheet>;
}

function Roles({ roles }: { roles: Role[] }) {
    const admin = useIsAdmin();
    const phone = usePhone();
    const census = useCensus();
    const setData = useSetApiData();
    const showError = useShowError();
    const owned = useOwnedForm<{ role?: Role }>(value => value.role?.id ?? 'new');
    const { value: form, show: setForm, sending: pending, spin } = owned;
    const [deleting, setDeleting] = useState<Role | null>(null);
    const add = useApiMutation<{ name: string }, RolesDataset>('PUT', '/roles');
    const edit = useApiMutation<Role, RolesDataset>('PATCH', '/roles');
    const remove = useDelete<RolesDataset>(id => `/roles/${id}`);
    const store = (next: RolesDataset) => setData<RolesDataset>('/roles', () => next);
    const count = (role: Role) => census.data?.data.filter(member => member.roleObject?.name === role.name).length ?? 0;
    const most = Math.max(0, ...roles.map(count));
    const submit = (name: string) => {
        const request = owned.begin();
        const handlers = { onSuccess: (next: RolesDataset) => { store(next); request.close(); }, onError: showError, onSettled: request.end };
        if (form?.role) edit.mutate({ ...form.role, name }, handlers);
        else add.mutate({ name }, handlers);
    };
    const confirmation = deleting ? (() => {
        const names = holders(census.data, member => member.roleObject?.name === deleting.name);
        return { title: `Delete ${deleting.name}?`, ...holdersSummary(names.length, 'role', 'They lose the role and get a notification'), members: names, action: 'Delete role' };
    })() : null;
    const closeDelete = (id: string) => setDeleting(current => current?.id === id ? null : current);
    const dialog = confirmation && deleting ? <ConfirmDialog confirmation={confirmation} pending={remove.isPending} spin={remove.isPending && remove.variables === deleting.id} census={census} onConfirm={() => remove.mutate(deleting.id, { onSuccess: next => { store(next); closeDelete(deleting.id); owned.closeWhere(value => value.role?.id === deleting.id); }, onError: error => { closeDelete(deleting.id); showError(error); } })} onClose={() => setDeleting(null)} /> : null;

    if (phone) return <div className="r7" data-testid="roles">
        {admin ? <button type="button" className="gd" onClick={() => setForm({})}><i className="mi">add</i>Add role</button> : null}
        <div className="pn r7l">{roles.map(role => {
            const members = count(role);
            const body = <><span><b>{role.name}</b>{members ? <span className="ab">{members} {members === 1 ? 'member' : 'members'}</span> : null}</span>{admin ? <i className="mi">chevron_right</i> : null}</>;
            return admin ? <button type="button" className="r7r" key={role.id} onClick={() => setForm({ role })}>{body}</button> : <div className="r7r" key={role.id}>{body}</div>;
        })}</div>
        {form ? <RoleSheet key={form.role?.id ?? 'new'} editing={form.role} subtitle={form.role ? `${count(form.role)} members` : undefined} pending={pending} spin={spin} onSubmit={submit} onCancel={() => setForm(null)} onDelete={form.role ? () => setDeleting(form.role!) : undefined} /> : null}
        {dialog}
    </div>;

    return <div className="k5" style={{ maxWidth: 1000 }} data-testid="roles">
        {admin ? <div className="bar"><button type="button" className="gd" onClick={() => setForm({})}><i className="mi">add</i>Add role</button></div> : null}
        <div className="pn kt">
        <div className="kr kh" style={{ gridTemplateColumns: columns }}><span>Role</span><span className="nr">Members</span><span /></div>
        {admin && form && !form.role ? <RoleRowForm initial="" pending={pending} spin={spin} onSubmit={submit} onCancel={() => setForm(null)} /> : null}
        {roles.map(role => {
            if (form?.role?.id === role.id) return <RoleRowForm key={role.id} initial={role.name} editing={role} pending={pending} spin={spin} onSubmit={submit} onCancel={() => setForm(null)} />;
            const members = count(role);
            const width = barWidth(members, most);
            return <div className="kr" style={{ gridTemplateColumns: columns }} key={role.id} data-testid="role-row">
                <span className="nm">{role.name}</span>
                <span className="mbar">{width ? <i style={{ width }} /> : null}<span className={`nr${members ? '' : ' n0'}`}>{members}</span></span>
                <span className="ac">{admin ? <><button className="icb" type="button" aria-label={`Edit ${role.name}`} onClick={() => setForm({ role })} data-tip="Edit"><i className="mi">edit</i></button><button type="button" className="del icb" aria-label={`Delete ${role.name}`} onClick={() => setDeleting(role)} data-tip="Delete"><i className="mi">delete_outline</i></button></> : null}</span>
            </div>;
        })}
    </div>{dialog}</div>;
}
