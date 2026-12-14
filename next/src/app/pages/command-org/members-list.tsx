import type { CSSProperties, ReactNode } from 'react';
import { Flag } from './flag';
import { memberName, type Member, type TreeNode } from './types';

const depth = (value: number) => ({ '--d': value }) as CSSProperties;

function MemberRow({ member, level, selected, phone, onSelect }: { member: Member; level?: number; selected: boolean; phone: boolean; onSelect: (member: Member) => void }) {
    return <button type="button" className={`mBi${selected ? ' on' : ''}`} style={level === undefined ? undefined : depth(level)} aria-current={selected ? 'true' : undefined} onClick={() => onSelect(member)} data-testid="member-row">
        <Flag nation={member.nation} /><b>{memberName(member)}</b><small>{member.roleObject?.name ?? ''}</small>{phone ? <i className="mi ch" aria-hidden="true">chevron_right</i> : null}
    </button>;
}

export function FlatMembers({ members, selected, phone, onSelect }: { members: Member[]; selected: string | null; phone: boolean; onSelect: (member: Member) => void }) {
    if (!members.length) return <div className="m6empty">No members match</div>;
    return <>{members.map(member => <MemberRow key={member.id} member={member} selected={member.id === selected} phone={phone} onSelect={onSelect} />)}</>;
}

function subtreeCount(node: TreeNode, members: Member[]): number {
    return members.filter(member => member.unitObject?.id === node.id).length + node.children.reduce((total, child) => total + subtreeCount(child, members), 0);
}

export function GroupedMembers({ root, members, selected, collapsed, phone, onToggle, onSelect }: { root: TreeNode; members: Member[]; selected: string | null; collapsed: string[]; phone: boolean; onToggle: (id: string) => void; onSelect: (member: Member) => void }) {
    const render = (node: TreeNode, level: number): ReactNode[] => {
        const count = subtreeCount(node, members);
        if (!count) return [];
        const open = !collapsed.includes(node.id);
        const own = members.filter(member => member.unitObject?.id === node.id);
        return [
            <button type="button" className="m7u" style={depth(level)} key={node.id} aria-expanded={open} onClick={() => onToggle(node.id)}><i className="mi" aria-hidden="true">{open ? 'expand_more' : 'chevron_right'}</i>{node.name}<small>{count}</small></button>,
            ...(open ? [...own.map(member => <MemberRow key={member.id} member={member} level={level + 1} selected={member.id === selected} phone={phone} onSelect={onSelect} />), ...node.children.flatMap(child => render(child, level + 1))] : [])
        ];
    };
    const rows = render(root, 0);
    return rows.length ? <>{rows}</> : <div className="m6empty">No members match</div>;
}

export function groupIds(root: TreeNode): string[] {
    return [root.id, ...root.children.flatMap(groupIds)];
}
