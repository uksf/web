import { useState, type CSSProperties } from 'react';
import { commandOrgGroups, type CommandOrgMember } from './command-org-members-fixture';
import { Flag, matches } from './command-org-members';

export function CommandOrgPhoneGroups({ members, query }: { members: CommandOrgMember[]; query: string }) {
    const [collapsed, setCollapsed] = useState<string[]>([]);
    let hiddenDepth = Infinity;
    return <>{commandOrgGroups.map(item => {
        if (item.depth <= hiddenDepth) hiddenDepth = Infinity;
        if (hiddenDepth !== Infinity) return null;
        const style = { '--d': item.depth } as CSSProperties;
        if (item.unit) {
            const isCollapsed = collapsed.includes(item.unit);
            if (isCollapsed) hiddenDepth = item.depth;
            return <button type="button" className="m7u" style={style} key={item.unit} aria-expanded={!isCollapsed} onClick={() => setCollapsed(isCollapsed ? collapsed.filter(name => name !== item.unit) : [...collapsed, item.unit!])}><i className="mi">{isCollapsed ? 'chevron_right' : 'expand_more'}</i>{item.unit}<small>{item.count}</small></button>;
        }
        const member = members.find(entry => entry.name === item.member);
        return member && matches(member, query) ? <a className="mBi" style={style} href={`/command/phone/members/member/${encodeURIComponent(member.name)}`} key={member.name}><Flag country={member.country} /><b>{member.name}</b><small>{member.role}</small></a> : null;
    })}</>;
}
