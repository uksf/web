import type { CSSProperties } from 'react';
import { missions, type MissionRow } from '../missions-fixture';
import { ValidationReport } from './validation-report';
import './missions-list.css';

const tabs = ['Campaigns', 'AAR', 'Missions', 'NPCs', 'Servers'];

function Mission({ row }: { row: MissionRow }) {
    return <div className={row.fresh ? 'tr new' : 'tr'}>
        <span><span className="mp" style={{ '--c': row.colour } as CSSProperties}><i />{row.map}</span></span>
        <span className="nm">{row.name}</span>
        <span className="dim">{row.size}</span>
        <span className="mono">{row.uploaded}</span>
        <span className="lp">{row.played ? <span>{row.played.when}</span> : <span className="np">Not played</span>}{row.played?.times ? <small>{row.played.times}</small> : null}{row.scheduled ? <span className="stp" style={{ '--c': row.scheduled.colour } as CSSProperties}><i />{row.scheduled.label}</span> : null}</span>
        <span className="acts3"><a className="ib3"><i className="mi">download</i></a><a className="ib3"><i className="mi">archive</i></a><a className="ib3"><i className="mi dlx">delete_outline</i></a></span>
    </div>;
}

export function MissionsPage() {
    return <main className="pg">
        <div className="ph"><div><h1>Operations</h1></div></div>
        <nav className="p1tabs">{tabs.map(tab => <a className={tab === 'Missions' ? 'on' : undefined} key={tab}>{tab}</a>)}</nav>
        <div className="p1body"><div className="rel"><div className="ms">
            <div className="mtb">
                <div className="inp3"><i className="mi">search</i>Filter by mission or map</div>
                <span className="seg3"><span className="on">Active <small>12</small></span><span>Archived <small>4</small></span></span>
                <span className="tgl"><i className="mi">workspaces</i>Group by map</span>
                <span className="f" />
                <a className="b1"><i className="mi">upload</i>Upload missions</a>
            </div>
            <ValidationReport file="kr_iron_wake_4.Chernarus.pbo" warnings={[
                { title: <>Warning: Configurable description.ext item <i>onLoadName</i> value is default</>, detail: <><i>onLoadName</i> in description.ext is the same as the default value. This should be changed based on your mission.</> },
                { title: 'Warning: Missing file: cba_settings.sqf', detail: 'The mission is missing a required file: cba_settings.sqf. Copy it from the template mission UKSFTemplate.VR in the modpack files.' },
            ]} />
            <div className="pn tbl">
                <div className="tr th"><span>Map</span><span>Mission</span><span>Size</span><span className="so">Uploaded <i className="mi">arrow_downward</i></span><span>Last played</span><span /></div>
                {missions.map(row => <Mission row={row} key={row.name} />)}
            </div>
        </div></div></div>
    </main>;
}
