import { useEffect, useRef, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../ui/page-header';
import { QueryView } from '../../states';
import { usePhone } from '../../shell/use-phone';
import { sampleChart, stacks, unitHref, useChart, type ChartNode, type ChartType, type UnitMember } from './units-data';
import './units.css';

const views: { type: ChartType; label: string; to: string }[] = [
    { type: 'combat', label: 'ORBAT', to: '/units/orbat' },
    { type: 'secondary', label: 'Secondary ORBAT', to: '/units/secondary' },
    { type: 'auxiliary', label: 'Auxiliary ORBAT', to: '/units/auxiliary' }
];

function MemberRow({ member, medics }: { member: UnitMember; medics: boolean }) {
    const via = medics && !member.chainOfCommandPosition && !member.isAttachedMedic ? member.attachedTroopName : null;
    return <div className="u6mr">
        <span className="u6mn">{member.name}</span>
        {member.chainOfCommandPosition ? <span className="u6pos">{member.chainOfCommandPosition}</span> : null}
        {via ? <span className="u6att u6via" title={`Attached to ${via}`}><i className="mi">medical_services</i>{via}</span>
            : medics && !member.chainOfCommandPosition && member.isAttachedMedic ? <span className="u6att" title="Attached combat medic"><i className="mi">medical_services</i></span> : null}
    </div>;
}

function UnitNode({ node, medics }: { node: ChartNode; medics: boolean }) {
    return <Link to={unitHref(node.id)} className={node.children.length ? 'u8n u8p' : 'u8n'}>
        <div className="u8h"><b>{node.name}</b>{node.callsign ? <span className="u6cs">{node.callsign}</span> : null}</div>
        {node.members.length ? <div className="u6nb">{node.members.map((member, index) => <MemberRow key={`${member.name}-${index}`} member={member} medics={medics} />)}</div> : null}
    </Link>;
}

function DeskBranch({ node, medics }: { node: ChartNode; medics: boolean }) {
    const groups = stacks(node);
    if (groups) return <li><div className="u8wrap">
        <UnitNode node={node} medics={medics} />
        <div className="u8cg" style={{ '--n': groups.length } as CSSProperties}>
            {groups.map((stack, index) => <div className="u8stk" key={index}>{stack.map(child => <div className="u8si" key={child.id}><UnitNode node={child} medics={medics} /></div>)}</div>)}
        </div>
    </div></li>;
    return <li><UnitNode node={node} medics={medics} />{node.children.length ? <ul>{node.children.map(child => <DeskBranch key={child.id} node={child} medics={medics} />)}</ul> : null}</li>;
}

function PhoneBranch({ node, medics }: { node: ChartNode; medics: boolean }) {
    return <li><UnitNode node={node} medics={medics} />{node.children.length ? <ul>{node.children.map(child => <PhoneBranch key={child.id} node={child} medics={medics} />)}</ul> : null}</li>;
}

function revealSelected(nav: HTMLElement) {
    const tab = nav.querySelector('[aria-current="page"]')?.getBoundingClientRect();
    if (!tab) return;
    const view = nav.getBoundingClientRect();
    const right = Math.min(view.right, window.innerWidth);
    if (tab.right > right) nav.scrollLeft += tab.right - right;
    if (tab.left < view.left) nav.scrollLeft -= view.left - tab.left;
}

export function OrbatTabs({ type }: { type: ChartType }) {
    const nav = useRef<HTMLElement>(null);
    useEffect(() => { if (nav.current) revealSelected(nav.current); }, [type]);
    return <nav ref={nav} className="u6stabs" aria-label="ORBAT views">
        {views.map(view => <Link key={view.type} to={view.to} className={view.type === type ? 'on' : ''} aria-current={view.type === type ? 'page' : undefined}>{view.label}</Link>)}
    </nav>;
}

export function OrbatPage({ type }: { type: ChartType }) {
    const phone = usePhone();
    const query = useChart(type);
    const medics = type === 'combat';
    return <div className={phone ? 'app-units phone' : 'app-units'} data-testid="orbat">
        <PageHeader title="Units" tabs={<OrbatTabs type={type} />} />
        <QueryView query={query} failed="The ORBAT failed to load" sample={sampleChart}>{root => phone
            ? <div className="u8v u8-cols"><ul><PhoneBranch node={root} medics={medics} /></ul></div>
            : <div className="u6oc u8t u8-cols" role="region" tabIndex={0} aria-label="Organisation chart"><ul><DeskBranch node={root} medics={medics} /></ul></div>}
        </QueryView>
    </div>;
}

export const CombatOrbat = () => <OrbatPage type="combat" />;
export const SecondaryOrbat = () => <OrbatPage type="secondary" />;
export const AuxiliaryOrbat = () => <OrbatPage type="auxiliary" />;
