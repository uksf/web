import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { NewRequestDialog } from '../cmd-requests/new-request-dialog';
import type { RequestKind } from '../cmd-requests/request-kinds';
import { Select } from '../../../ui/select';
import { CommandFrame } from './command-frame';
import { useShowError } from './data';
import { MemberDetail } from './member-detail';
import { membersPath, sorts, useMembers, useMembersState, viewModes } from './members-data';
import { FlatMembers, GroupedMembers, groupIds } from './members-list';
import { Sheet } from './sheet';
import { memberName, type Member, type Paged, type UnitTree } from './types';
import { flattenTree } from './unit-tree';

const tabletQuery = '(max-width: 1023px)';
const subscribe = (notify: () => void) => { const list = window.matchMedia(tabletQuery); list.addEventListener('change', notify); return () => list.removeEventListener('change', notify); };
const useTablet = () => useSyncExternalStore(subscribe, () => window.matchMedia(tabletQuery).matches, () => false);

export function MembersPage() {
    const state = useMembersState();
    const path = membersPath(state);
    const query = useMembers(path);
    return <CommandFrame><Members state={state} path={path} query={query} /></CommandFrame>;
}

function Members({ state, path, query }: { state: ReturnType<typeof useMembersState>; path: string; query: ReturnType<typeof useMembers> }) {
    const { filter, page, size, sort, view, grouped, selected, update } = state;
    const phone = usePhone();
    const tablet = useTablet() && !phone;
    const showError = useShowError();
    const setData = useSetApiData();
    const tree = useApiQuery<UnitTree>('/units/tree');
    const [text, setText] = useState(filter);
    const [collapsed, setCollapsed] = useState<string[]>([]);
    const [request, setRequest] = useState<{ kind: RequestKind; memberId: string } | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const search = (value: string) => { setText(value); clearTimeout(timer.current); timer.current = setTimeout(() => update({ filter: value || null, page: null }), 150); };
    const members = query.data?.data ?? [];
    const total = query.data?.totalCount ?? 0;
    const current = members.find(member => member.id === selected) ?? (phone ? undefined : members[0]);
    const root = tree.data?.combatNodes[0];
    const units = flattenTree(tree.data ? [...tree.data.combatNodes, ...tree.data.auxiliaryNodes, ...tree.data.secondaryNodes] : []);
    const troopName = (id: string) => units.find(unit => unit.node.id === id)?.node.name;
    const select = (member: Member) => update({ member: member.id });
    const saveQualifications = (member: Member) => (next: Member['qualifications']) => setData<Paged<Member> | undefined>(path, data => data && { ...data, data: data.data.map(item => item.id === member.id ? { ...item, qualifications: next } : item) });
    const detail = (member: Member) => <MemberDetail member={member} troopName={troopName} onRequest={kind => setRequest({ kind, memberId: member.id })} onQualifications={saveQualifications(member)} onError={showError} />;
    const allCollapsed = root ? groupIds(root).every(id => collapsed.includes(id)) : false;
    const start = total ? page * size + 1 : 0;
    const end = Math.min(total, (page + 1) * size);
    const hint = <div className="m6hint"><i className="mi">info</i>Combine words with <code>AND</code> or <code>OR</code>, for example <code>Medic AND Sabre</code></div>;
    const list = grouped && root
        ? <GroupedMembers root={root} members={members} selected={current?.id ?? null} collapsed={collapsed} onToggle={id => setCollapsed(items => items.includes(id) ? items.filter(item => item !== id) : [...items, id])} onSelect={select} />
        : <FlatMembers members={members} selected={current?.id ?? null} onSelect={select} />;
    const picker = <div className="pk8"><Select id="command-member-picker" label="Member" value={current?.id ?? ''} options={members.map(member => ({ value: member.id, label: memberName(member) }))} onChange={id => update({ member: id })} className="sel"><span className="lb">Member</span><b>{current ? memberName(current) : 'Select a member'}</b><span className="f" /><small>{current ? `${current.roleObject?.name ?? ''} · ${current.unitObject?.name ?? ''}` : ''}</small><i className="mi">expand_more</i></Select></div>;
    const searchBox = <div className="inp2"><i className="mi">search</i><input className={text ? '' : 'ph'} aria-label="Search members" placeholder="Name, rank, role or unit" value={text} onChange={event => search(event.target.value)} /></div>;
    const views = <span className="m6seg" role="group" aria-label="Members to show">{viewModes.map(([mode, label]) => <button type="button" key={mode} className={view === mode ? 'on' : undefined} aria-pressed={view === mode} onClick={() => update({ view: mode === 'all' ? null : mode, page: null })}>{label}</button>)}</span>;
    const toggleGroup = () => update({ group: grouped ? null : 'true', page: null });
    const collapse = <button type="button" className="ib gb" aria-label={allCollapsed ? 'Expand all units' : 'Collapse all units'} onClick={() => setCollapsed(allCollapsed || !root ? [] : groupIds(root))}><i className="mi">{allCollapsed ? 'unfold_more' : 'unfold_less'}</i></button>;
    const pager = <span className="m6pg">{`${start} – ${end} of ${total}`}<button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => update({ page: page - 1 ? String(page - 1) : null })}><i className="mi">chevron_left</i></button><button type="button" aria-label="Next page" disabled={end >= total} onClick={() => update({ page: String(page + 1) })}><i className="mi">chevron_right</i></button></span>;
    const listPanel = <div className={`pn m6t m7l list-rows ${grouped ? 'mBl' : 'mFl'}`}>{list}</div>;
    const overlays = <>
        {phone && current ? <Sheet title="Member" onBack={() => update({ member: null })}><div className="mFs">{detail(current)}</div></Sheet> : null}
        {request ? <NewRequestDialog kind={request.kind} memberIds={[request.memberId]} onClose={() => setRequest(null)} onCreated={() => void query.refetch()} /> : null}
    </>;
    if (phone) return <div className="m6 mFp" data-testid="members">
        <div className="m6tb">{searchBox}{grouped ? hint : null}{views}<button type="button" className={`ib gb${grouped ? ' sel2' : ''}`} aria-label="Group by unit" aria-pressed={grouped} onClick={toggleGroup}><i className="mi">account_tree</i></button>{grouped ? collapse : null}</div>
        <QueryView query={query} failed="Members did not load">{() => <>{listPanel}{grouped ? null : pager}</>}</QueryView>
        {grouped ? null : hint}
        {overlays}
    </div>;
    return <div className="m6" data-testid="members">
        <div className="m6tb">
            {searchBox}
            {grouped ? hint : null}
            {views}
            <button type="button" className={`gb${grouped ? ' sel2' : ''}`} aria-pressed={grouped} onClick={toggleGroup}><i className="mi">account_tree</i>Group by unit</button>
            {grouped ? null : <Select id="command-member-sort" label="Sort members" value={sort} options={sorts} onChange={value => { const [mode, dir] = value.split(':'); update({ sort: value === 'rank:1' ? null : mode, dir: dir === '1' ? null : dir, page: null }); }} className="gb m6sort" iconClassName="mi" />}
            <span className="f" />
            {grouped ? collapse : pager}
        </div>
        {grouped ? null : hint}
        <QueryView query={query} failed="Members did not load">{() => <div className="m6split">{tablet ? picker : listPanel}{current ? <div className="pn m6sp mFd" data-testid="member-detail">{detail(current)}</div> : null}</div>}</QueryView>
        {overlays}
    </div>;
}
