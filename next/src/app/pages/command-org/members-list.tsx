import type { CSSProperties, ReactNode } from 'react';
import { Chevron, Expand } from '../../../ui/expand';
import { Flag } from '../../../ui/flag';
import { memberName, type Member, type TreeNode } from './types';

const depth = (value: number) => ({ '--d': value }) as CSSProperties;

function MemberRow({ member, level, selected, onSelect }: { member: Member; level?: number; selected: boolean; onSelect: (member: Member) => void }) {
    return <button type="button" className={`lrow s56 mBi${selected ? ' on' : ''}`} style={level === undefined ? undefined : depth(level)} aria-current={selected ? 'true' : undefined} onClick={() => onSelect(member)} data-testid="member-row">
        <Flag nation={member.nation} /><b>{memberName(member)}</b><small>{member.roleObject?.name ?? ''}</small>
    </button>;
}

export function FlatMembers({ members, selected, onSelect }: { members: Member[]; selected: string | null; onSelect: (member: Member) => void }) {
    if (!members.length) return <div className="m6empty">No members match</div>;
    return <>{members.map(member => <MemberRow key={member.id} member={member} selected={member.id === selected} onSelect={onSelect} />)}</>;
}

function subtreeCount(node: TreeNode, members: Member[]): number {
    return members.filter(member => member.unitObject?.id === node.id).length + node.children.reduce((total, child) => total + subtreeCount(child, members), 0);
}

export function GroupedMembers({ root, members, selected, collapsed, onToggle, onSelect }: { root: TreeNode; members: Member[]; selected: string | null; collapsed: string[]; onToggle: (id: string) => void; onSelect: (member: Member) => void }) {
    const render = (node: TreeNode, level: number): ReactNode[] => {
        const count = subtreeCount(node, members);
        if (!count) return [];
        const open = !collapsed.includes(node.id);
        const own = members.filter(member => member.unitObject?.id === node.id);
        return [
            <button type="button" className="m7u" style={depth(level)} key={node.id} aria-expanded={open} onClick={() => onToggle(node.id)}><Chevron open={open} side />{node.name}<small>{count}</small></button>,
            <Expand open={open} key={`${node.id}-members`}>{own.map(member => <MemberRow key={member.id} member={member} level={level + 1} selected={member.id === selected} onSelect={onSelect} />)}{node.children.flatMap(child => render(child, level + 1))}</Expand>
        ];
    };
    const rows = render(root, 0);
    return rows.length ? <>{rows}</> : <div className="m6empty">No members match</div>;
}

export function groupIds(root: TreeNode): string[] {
    return [root.id, ...root.children.flatMap(groupIds)];
}
