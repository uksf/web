import { Fragment } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { PageNotFound, QueryView } from '../../states';
import { usePhone } from '../../shell/use-phone';
import { attachmentLabel, chartTypes, nodePath, sampleUnit, unitHref, useChart, useUnit, type Unit } from './units-data';
import './units.css';

const orbatPaths = ['/units/orbat', '/units/auxiliary', '/units/secondary'];

function Crumbs({ unit, orbat }: { unit: Unit; orbat: string }) {
    const chart = useChart(chartTypes[unit.branch] ?? 'combat');
    const ancestors = nodePath(chart.data, unit.id).slice(0, -1);
    return <nav className="u6crumb3" aria-label="Unit path">
        <Link to={orbat}>ORBAT</Link><i className="mi" aria-hidden="true">chevron_right</i>
        {ancestors.map(step => <Fragment key={step.id}><Link to={unitHref(step.id)}>{step.name}</Link><i className="mi" aria-hidden="true">chevron_right</i></Fragment>)}
        <span>{unit.name}</span>
    </nav>;
}

function UnitDetail({ unit }: { unit: Unit }) {
    const phone = usePhone();
    const navigate = useNavigate();
    const location = useLocation();
    const orbat = orbatPaths[unit.branch] ?? orbatPaths[0];
    const chain = unit.unitMembers.filter(member => member.chainOfCommandPosition);
    const rest = unit.unitMembers.filter(member => !member.chainOfCommandPosition);
    const back = () => location.key === 'default' ? navigate(orbat) : navigate(-1);
    return <>
        {phone ? null : <Crumbs unit={unit} orbat={orbat} />}
        <div className="u6uh"><button type="button" className="u6bk icb lg" aria-label="Back" onClick={back}><i className="mi">arrow_back</i></button><h1>{unit.name}</h1></div>
        <dl className="u6fx">
            <div><dt>Callsign</dt><dd>{unit.callsign || '—'}</dd></div>
            {unit.parentName && unit.parent ? <div><dt>Parent unit</dt><dd><Link to={unitHref(unit.parent)} className="u6gl">{unit.parentName}</Link></dd></div> : null}
            <div><dt>Members</dt><dd>{unit.unitMembers.length}</dd></div>
        </dl>
        {chain.length ? <><span className="k2">Chain of command</span>
            <div className="u6ccg">{chain.map(member => <div className="pn u6cc" key={`${member.chainOfCommandPosition}-${member.name}`}><span className="k2">{member.chainOfCommandPosition}</span><b>{member.name}</b><span className="u6r">{member.role}</span></div>)}</div></> : null}
        <span className="k2">Members</span>
        {rest.length ? <div className="pn u6tb2">{rest.map(member => {
            const attachment = attachmentLabel(member);
            return <div className="lrow s42 m56 u6tr" key={member.name}>
                <span className="u6n">{member.name}</span><span className="u6r">{member.role}</span>
                <span className="u7med">{attachment ? <><i className="mi">medical_services</i>{attachment}</> : null}</span>
            </div>;
        })}</div> : <div className="pn u6tb2"><div className="u6tr"><span className="u6r">No other members</span></div></div>}
    </>;
}

const missing = { title: 'Unit not found', detail: 'This unit does not exist', back: { label: 'Back to ORBAT', to: '/units/orbat' } };

export function UnitPage() {
    const { id = '' } = useParams();
    const query = useUnit(id);
    return <div className="app-units" data-testid="unit">
        <QueryView query={query} failed="This unit failed to load" sample={sampleUnit} notFound={missing}>{unit => unit ? <UnitDetail unit={unit} /> : <PageNotFound {...missing} />}</QueryView>
    </div>;
}
