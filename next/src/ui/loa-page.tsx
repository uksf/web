import type { CSSProperties } from 'react';
import type { HomeSpec } from '../home-boards';
import { navigation } from '../home-fixture';
import { ParticleCanvas } from '../particle-canvas';
import './loa-page.css';

const rows = [
    ['Pte.Dunmore.W', '0%', '100%', 'until Tue 1 Dec'],
    ['Pte.Wren.B', '0%', '100%', 'until Thu 31 Dec'],
    ['Cpl.Whitlock.S', '0%', '40.476%', 'until Wed 4 Nov'],
    ['Pte.Kowalski.J', '11.9%', '28%', '4–16 Nov'],
    ['LCpl.Sinclair.R', '20%', '18%', '2–9 Nov'],
    ['Cpl.Okafor.N', '35%', '22%', '9–18 Nov'],
    ['Pte.Achebe.K', '48%', '16%', '16–22 Nov'],
    ['Pte.Fenwick.C', '8%', '30%', '26 Oct–8 Nov'],
    ['CSgt.Moorcroft.A', '55%', '20%', '16–24 Nov'],
    ['Pte.Hughes.T', '62%', '14%', '18–24 Nov'],
    ['Maj.Ashworth.R', '70%', '12%', '23–28 Nov'],
    ['Pte.Fenwick.C', '80%', '15%', '23 Nov–1 Dec'],
];

export function LoaPage({ spec }: { spec: HomeSpec }) {
    return <div className="vh frame" data-testid="home" style={{ '--frame-h': `${spec.frameH}px`, '--body-h': `${spec.bodyH}px` } as CSSProperties}><div className="fx"><ParticleCanvas board={spec.sand} frame={{ width: spec.sandW, height: spec.sandH }} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a className="ic">notifications_none</a><a className="av">JH</a></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, name]) => <a className={name === 'Personnel' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav><main className="pg"><div className="ph"><h1>Personnel</h1></div><nav className="p1tabs"><a>Roster</a><a className="on">LOAs</a><a>Discharges</a></nav><div className="p1bar"><span className="gd">New LOA</span><span className="f" /><span className="inp2"><i className="mi">search</i>Filter</span><span className="gb"><i className="mi">people_outline</i>All</span><span className="gb"><i className="mi">calendar_view_month</i>All dates</span></div><span className="gmt">All dates and times are in GMT</span><div className="pn p4gantt"><div className="p4gr p4ax"><span /><span className="p4gt"><span style={{ left: '0%' }}>19 Oct</span><span style={{ left: '16.667%' }}>26 Oct</span><span style={{ left: '33.333%' }}>2 Nov</span><span style={{ left: '50%' }}>9 Nov</span><span style={{ left: '66.667%' }}>16 Nov</span><span style={{ left: '83.333%' }}>23 Nov</span></span></div>{rows.map(([name, left, width, label]) => <div className="p4gr" key={`${name}-${left}`}><span className="p4gn"><b>{name}</b></span><span className="p4gt"><span className="p4bar" style={{ left, width, '--bc': '#7cc58a' } as CSSProperties}>{label}</span></span></div>)}</div></main></div><div className="ovl" /><div className="dlg3" style={{ width: 520, marginLeft: -218 }}><div className="dh"><span className="ttl3">New LOA</span><span className="f" /><a className="ib"><i className="mi">close</i></a></div><div className="gmt">All dates are in GMT</div><div className="dbd"><div className="cf"><label>Reason</label><a className="inp2 ta"><span className="ph">Why you will be away</span></a></div><div className="row2"><div className="cf"><label>Start date</label><div className="inp2"><span className="ph">dd/mm/yyyy</span><span className="f" /><i className="mi">calendar_today</i></div></div><div className="cf"><label>End date (inclusive)</label><div className="inp2"><span className="ph">dd/mm/yyyy</span><span className="f" /><i className="mi">calendar_today</i></div></div></div></div><div className="dft2"><a className="gb">Cancel</a><span className="f" /><a className="gd off2">Submit</a></div></div></div>;
}
