import { BusyButton } from '../../../ui/busy-button';
import { Fragment, useState } from 'react';
import { useCore } from '../../core-context';
import { isApiError, useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { CommandFrame } from './command-frame';
import { ConfirmDialog, holdersSummary } from './confirm-dialog';
import { barWidth, holders, useCensus, useDelete, useIsAdmin, useShowError } from './data';
import { emptyRank, RankRowForm, RankSheet, type RankDraft } from './rank-form';
import { moveItem, useReorder } from './reorder';
import type { Rank } from './types';
import { useOwnedForm } from './use-owned-form';

const columns = '28px minmax(0,1.4fr) minmax(0,.75fr) minmax(0,.65fr) minmax(0,1.3fr) 120px 64px';
type Form = { mode: 'add' } | { mode: 'insert'; index: number } | { mode: 'edit'; rank: Rank };

const slotOf = (form: Form) => form.mode === 'edit' ? form.rank.id : form.mode === 'insert' ? `insert:${form.index}` : 'add';

const sampleRanks: Rank[] = rows(12, index => ({ id: String(index), name: words(12, index), abbreviation: words(4, index), teamspeakGroup: '000', discordRoleId: words(18), order: index }));

export function RanksPage() {
    const query = useApiQuery<Rank[]>('/ranks');
    return <CommandFrame><QueryView query={query} failed="Ranks did not load" sample={sampleRanks}>{ranks => <Ranks ranks={ranks} />}</QueryView></CommandFrame>;
}

function draftOf(rank: Rank): RankDraft {
    return { name: rank.name, abbreviation: rank.abbreviation, teamspeakGroup: rank.teamspeakGroup ?? '', discordRoleId: rank.discordRoleId ?? '' };
}

function Ranks({ ranks }: { ranks: Rank[] }) {
    const admin = useIsAdmin();
    const phone = usePhone();
    const census = useCensus();
    const setData = useSetApiData();
    const showError = useShowError();
    const { api, messages } = useCore();
    const owned = useOwnedForm<Form>(slotOf);
    const { value: form, show: setForm, sending: busy, spin } = owned;
    const [deleting, setDeleting] = useState<Rank | null>(null);
    const add = useApiMutation<RankDraft>('POST', '/ranks');
    const edit = useApiMutation<Rank, Rank[]>('PATCH', '/ranks');
    const remove = useDelete<Rank[]>(id => `/ranks/${id}`);
    const order = useApiMutation<Rank[], Rank[]>('POST', '/ranks/order');
    const store = (next: Rank[]) => setData<Rank[]>('/ranks', () => next);
    const [moving, setMoving] = useState('');
    const saveOrder = (next: Rank[], key = '') => { setMoving(key); order.mutate(next, { onSuccess: store, onError: showError }); };
    const reorder = useReorder(ranks, next => saveOrder(next), order.isPending);
    const count = (rank: Rank) => census.data?.data.filter(member => member.rankObject?.name === rank.name).length ?? 0;
    const most = Math.max(0, ...ranks.map(count));

    const submit = (draft: RankDraft) => {
        if (!form) return;
        const request = owned.begin();
        const fail = (error: unknown) => { request.end(); showError(error); };
        if (form.mode === 'edit') {
            edit.mutate({ ...form.rank, ...draft }, { onSuccess: next => { store(next); request.end(); request.close(); }, onError: fail });
            return;
        }
        add.mutate(draft, {
            onSuccess: async () => {
                try {
                    const fresh = await api.request<Rank[]>('GET', '/ranks');
                    store(fresh);
                    if (form.mode === 'insert') {
                        const created = fresh.find(rank => rank.name === draft.name);
                        if (!created) throw new Error('Created rank was not found in the refreshed list');
                        const others = fresh.filter(rank => rank !== created);
                        const placed = [...others.slice(0, form.index), created, ...others.slice(form.index)];
                        store(await api.request<Rank[]>('POST', '/ranks/order', placed));
                    } else store(fresh);
                    request.end();
                    request.close();
                } catch (error) {
                    request.end();
                    request.close();
                    messages.failed(`${draft.name} was created, but its list or order could not be updated: ${isApiError(error) && error.error ? error.error : error instanceof Error ? error.message : 'Request failed'}. Refresh before retrying.`);
                }
            },
            onError: fail
        });
    };
    const confirmDelete = () => {
        if (!deleting) return;
        const close = () => setDeleting(current => current?.id === deleting.id ? null : current);
        remove.mutate(deleting.id, { onSuccess: next => { store(next); close(); owned.closeWhere(value => value.mode === 'edit' && value.rank.id === deleting.id); }, onError: error => { close(); showError(error); } });
    };
    const confirmation = deleting ? (() => {
        const names = holders(census.data, member => member.rankObject?.name === deleting.name);
        return { title: `Delete ${deleting.name}?`, ...holdersSummary(names.length, 'rank', 'They lose the rank and get a notification'), members: names, action: 'Delete rank' };
    })() : null;
    const dialog = confirmation && deleting ? <ConfirmDialog confirmation={confirmation} pending={remove.isPending} spin={remove.isPending && remove.variables === deleting.id} census={census} onConfirm={confirmDelete} onClose={() => setDeleting(null)} /> : null;

    if (phone) {
        const editing = form?.mode === 'edit' ? form.rank : undefined;
        return <div className="r7" data-testid="ranks">
            {admin ? <button type="button" className="gd" onClick={() => setForm({ mode: 'add' })}><i className="mi">add</i>Add rank</button> : null}
            <div className="pn r7l">{ranks.map((rank, index) => {
                const members = count(rank);
                const body = <><span><b>{rank.name}</b><span className="ab">{rank.abbreviation}{members ? ` · ${members} ${members === 1 ? 'member' : 'members'}` : ''}</span></span>{admin ? <i className="mi">chevron_right</i> : null}</>;
                return admin ? <div key={rank.id} style={{ display: 'flex', alignItems: 'center' }}>
                    <BusyButton busy={order.isPending} spin={order.isPending && moving === `${rank.id}:up`} type="button" className="hd" aria-label={`Move ${rank.name} up`} disabled={index === 0} onClick={() => saveOrder(moveItem(ranks, index, index - 1), `${rank.id}:up`)} style={{ minWidth: 44, minHeight: 44, opacity: index === 0 || order.isPending ? 0.35 : 1 }} data-tip="Move up"><i className="mi" aria-hidden="true">arrow_upward</i></BusyButton>
                    <BusyButton busy={order.isPending} spin={order.isPending && moving === `${rank.id}:down`} type="button" className="hd" aria-label={`Move ${rank.name} down`} disabled={index === ranks.length - 1} onClick={() => saveOrder(moveItem(ranks, index, index + 1), `${rank.id}:down`)} style={{ minWidth: 44, minHeight: 44, opacity: index === ranks.length - 1 || order.isPending ? 0.35 : 1 }} data-tip="Move down"><i className="mi" aria-hidden="true">arrow_downward</i></BusyButton>
                    <button type="button" className="r7r" onClick={() => setForm({ mode: 'edit', rank })}>{body}</button>
                </div> : <div key={rank.id} className="r7r">{body}</div>;
            })}</div>
            {form ? <RankSheet key={editing?.id ?? 'new'} initial={editing ? draftOf(editing) : emptyRank} editing={editing} subtitle={editing ? `${editing.abbreviation} · ${count(editing)} members` : undefined} pending={busy} spin={spin} onSubmit={submit} onCancel={() => setForm(null)} onDelete={editing ? () => setDeleting(editing) : undefined} /> : null}
            {dialog}
        </div>;
    }

    if (!admin) return <div className="k5" data-testid="ranks"><div className="pn kt" style={{ maxWidth: 760 }}><div className="kr kh" style={{ gridTemplateColumns: 'minmax(0,1fr) 160px' }}><span>Name</span><span>Abbreviation</span></div>{ranks.map(rank => <div className="kr" key={rank.id} style={{ gridTemplateColumns: 'minmax(0,1fr) 160px' }}><span className="nm">{rank.name}</span><span className="mo">{rank.abbreviation}</span></div>)}</div></div>;

    const rowForm = (mode: 'add' | 'insert', key: string) => <RankRowForm key={key} initial={emptyRank} columns={columns} mode={mode} pending={busy} spin={spin} onSubmit={submit} onCancel={() => setForm(null)} />;
    return <div className="k5" data-testid="ranks">
        <div className="bar"><button type="button" className="gd" onClick={() => setForm({ mode: 'add' })}><i className="mi">add</i>Add rank</button></div>
        <div className="pn kt gut scroll" style={{ maxWidth: 1180 }}>
            <div className="kr kh" style={{ gridTemplateColumns: columns }}><span /><span>Name</span><span>Abbreviation</span><span>TeamSpeak</span><span>Discord role ID</span><span className="nr">Members</span><span /></div>
            {form?.mode === 'add' ? rowForm('add', 'add') : null}
            {ranks.map((rank, index) => {
                const members = count(rank);
                const width = barWidth(members, most);
                const drag = reorder.row(rank, index);
                return <Fragment key={rank.id}>
                    {form?.mode === 'insert' && form.index === index ? rowForm('insert', 'insert') : null}
                    {form?.mode === 'edit' && form.rank.id === rank.id ? <RankRowForm initial={draftOf(rank)} editing={rank} columns={columns} mode="edit" pending={busy} spin={spin} onSubmit={submit} onCancel={() => setForm(null)} />
                        : <div className={`kr${drag.dragging ? ' dragging' : ''}${drag.over ? ' drop' : ''}`} style={{ gridTemplateColumns: columns }} onDragOver={drag.onDragOver} onDrop={drag.onDrop} data-testid="rank-row">
                            <button className="hd" {...reorder.handle(rank, index, rank.name)}><i className="mi">drag_indicator</i></button>
                            <span className="nm">{rank.name}</span>
                            <span className="mo">{rank.abbreviation}</span>
                            {rank.teamspeakGroup ? <span className="mo">{rank.teamspeakGroup}</span> : <span className="ns">Not set</span>}
                            {rank.discordRoleId ? <span className="mo">{rank.discordRoleId}</span> : <span className="ns">Not set</span>}
                            <span className="mbar">{width ? <i style={{ width }} /> : null}<span className={`nr${members ? '' : ' n0'}`}>{members}</span></span>
                            <span className="ac"><button className="icb" type="button" aria-label={`Edit ${rank.name}`} onClick={() => setForm({ mode: 'edit', rank })} data-tip="Edit"><i className="mi">edit</i></button><button type="button" className="del icb" aria-label={`Delete ${rank.name}`} onClick={() => setDeleting(rank)} data-tip="Delete"><i className="mi">delete_outline</i></button></span>
                            {form ? null : <button type="button" className="ins" aria-label={`Insert a rank after ${rank.name}`} onClick={() => setForm({ mode: 'insert', index: index + 1 })} data-tip="Insert rank"><i className="mi">add</i></button>}
                        </div>}
                </Fragment>;
            })}
        </div>
        {dialog}
    </div>;
}
