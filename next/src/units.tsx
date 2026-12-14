import type { CSSProperties } from 'react';
import { useBoardWidth } from './auth-shell';
import { DeskChrome, PhoneChrome } from './section-chrome';
import { NotFound } from './ui/states';
import { auxiliary, orbat, secondary, subUnits, type Unit, type UnitMember, unitPath } from './units-fixture';
import sand from './units-sand.json';
import './ui/units.css';
import './ui/units-phone.css';

export type OrbatView = 'orbat' | 'secondary' | 'auxiliary';

const views: { id: OrbatView; label: string; href: string; root: Unit; width: number; height: number }[] = [
    { id: 'orbat', label: 'ORBAT', href: '/units', root: orbat, width: 1900, height: 1200 },
    { id: 'secondary', label: 'Secondary ORBAT', href: '/units/secondary', root: secondary, width: 1440, height: 820 },
    { id: 'auxiliary', label: 'Auxiliary ORBAT', href: '/units/auxiliary', root: auxiliary, width: 1440, height: 960 },
];

const unitHref = (item: Unit) => `/units/unit/${item.id}`;

function MemberRow({ member }: { member: UnitMember }) {
    const attachment = member.attachment;
    return <div className="u6mr">
        <span className="u6mn">{member.name}</span>
        {member.position ? <span className="u6pos">{member.position}</span> : null}
        {attachment?.via ? <span className="u6att u6via"><i className="mi">{attachment.icon}</i>{attachment.via}</span>
            : attachment ? <span className="u6att" title={attachment.title}><i className="mi">{attachment.icon}</i></span> : null}
    </div>;
}

function UnitNode({ item }: { item: Unit }) {
    return <a href={unitHref(item)} className={item.primary ? 'u8n u8p' : 'u8n'}>
        <div className="u8h"><b>{item.name}</b>{item.callsign ? <span className="u6cs">{item.callsign}</span> : null}</div>
        {item.members.length ? <div className="u6nb">{item.members.map((member, index) => <MemberRow key={index} member={member} />)}</div> : null}
    </a>;
}

function DeskBranch({ item }: { item: Unit }) {
    if (item.groups) return <li><div className="u8wrap">
        <UnitNode item={item} />
        <div className="u8cg" style={{ '--n': item.groups.length } as CSSProperties}>
            {item.groups.map((stack, index) => <div className="u8stk" key={index}>{stack.map(child => <div className="u8si" key={child.id}><UnitNode item={child} /></div>)}</div>)}
        </div>
    </div></li>;
    return <li><UnitNode item={item} />{item.children ? <ul>{item.children.map(child => <DeskBranch key={child.id} item={child} />)}</ul> : null}</li>;
}

function PhoneBranch({ item }: { item: Unit }) {
    const children = subUnits(item);
    return <li><UnitNode item={item} />{children.length ? <ul>{children.map(child => <PhoneBranch key={child.id} item={child} />)}</ul> : null}</li>;
}

function OrbatTabs({ view }: { view: OrbatView }) {
    return <nav className="u6stabs">{views.map(item => <a key={item.id} href={item.href} className={item.id === view ? 'on' : ''} aria-current={item.id === view ? 'page' : undefined}>{item.label}</a>)}</nav>;
}

export function Units({ view = 'orbat', width }: { view?: OrbatView; width?: number }) {
    const phone = useBoardWidth(width) < 600;
    const current = views.find(item => item.id === view) ?? views[0];
    if (phone) return <PhoneChrome scope="unitsp" sand="phoneOrbat" board={sand.phoneOrbat} width={375} height={2000}>
        <main className="pg">
            <div className="ph"><div><h1>Units</h1></div></div>
            <OrbatTabs view={view} />
            <div className="u8v u8-cols"><ul><PhoneBranch item={current.root} /></ul></div>
        </main>
    </PhoneChrome>;
    return <DeskChrome scope="units" active="Units" sand={current.id} board={sand[current.id]} width={current.width} height={current.height}>
        <main className="pg">
            <div className="ph"><div><h1>Units</h1></div></div>
            <OrbatTabs view={view} />
            <div className="u6oc u8t u8-cols"><ul><DeskBranch item={current.root} /></ul></div>
        </main>
    </DeskChrome>;
}

function UnitDetail({ item, path, crumbs }: { item: Unit; path: Unit[]; crumbs: boolean }) {
    const parent = path.at(-2);
    const chain = item.members.filter(member => member.position);
    const rest = item.members.filter(member => !member.position);
    return <main className="pg">
        {crumbs ? <div className="u6crumb3"><a href="/units">ORBAT</a><i className="mi">chevron_right</i>{path.slice(0, -1).map(step => [<a key={step.id} href={unitHref(step)}>{step.name}</a>, <i key={`${step.id}-i`} className="mi">chevron_right</i>])}<span>{item.name}</span></div> : null}
        <div className="u6uh"><a href="/units" className="u6bk" aria-label="Back to ORBAT"><i className="mi">arrow_back</i></a><h1>{item.name}</h1></div>
        <dl className="u6fx">
            <div><dt>Callsign</dt><dd>{item.callsign ?? '—'}</dd></div>
            {parent ? <div><dt>Parent unit</dt><dd><a href={unitHref(parent)} className="u6gl">{parent.name}</a></dd></div> : null}
            <div><dt>Members</dt><dd>{item.members.length}</dd></div>
        </dl>
        <span className="k2">Chain of command</span>
        <div className="u6ccg">{chain.map(member => <div className="pn u6cc" key={member.name}><span className="k2">{member.position}</span><b>{member.name}</b><span className="u6r">{member.role}</span></div>)}</div>
        <span className="k2">Members</span>
        <div className="pn u6tb2">{rest.map(member => <div className="u6tr" key={member.name}>
            <span className="u6n">{member.name}</span><span className="u6r">{member.role}</span>
            <span className="u7med">{member.attachment ? [<i key="i" className="mi">{member.attachment.icon}</i>, member.attachment.label] : null}</span>
        </div>)}</div>
    </main>;
}

export function UnitPage({ id, width }: { id: string; width?: number }) {
    const phone = useBoardWidth(width) < 600;
    const path = [orbat, secondary, auxiliary].map(root => unitPath(root, id)).find(found => found.length) ?? [];
    const item = path.at(-1);
    if (!item) return <NotFound title="Unit not found" detail="This unit does not exist" />;
    if (phone) return <PhoneChrome scope="unitsp" sand="phoneUnit" board={sand.phoneUnit} width={375} height={812}>
        <UnitDetail item={item} path={path} crumbs={false} />
    </PhoneChrome>;
    return <DeskChrome scope="units" active="Units" sand="unit" board={sand.unit} width={1440} height={900}>
        <UnitDetail item={item} path={path} crumbs />
    </DeskChrome>;
}
