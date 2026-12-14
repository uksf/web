import { useState } from 'react';
import data from './personnel-data.json';
import { personnelBoard, viewTabs, type PersonnelView } from './personnel-boards';
import { Discharges, type Discharged } from './ui/discharges';
import { LoaGantt, LoaStrips, type Gantt, type Strips, type Viewer } from './ui/loa-gantt';
import { LoaToolbar, NoMatches, PastLoas, type LoaFilters, type PastLoa } from './ui/loa-list';
import { NewLoaDialog, type LoaForm } from './ui/loa-dialog';
import { PersonnelFrame } from './ui/personnel-frame';
import { Roster } from './ui/roster';
import './ui/personnel-guard.css';
import './ui/personnel-a.css';
import './ui/personnel-b.css';
import './ui/personnel-c.css';

type LoaView = { bar: LoaFilters; head?: { text: string; count: string }; gantt?: Gantt; strips?: Strips; past?: PastLoa[]; empty?: boolean };

const views = data.views as Record<string, LoaView>;
const loaForms: Partial<Record<PersonnelView, LoaForm>> = {
    new: { reason: 'Away with family for half term, back for training on Wed 04 Nov.', start: '30/10/2026', end: '01/11/2026', emergency: false },
    'new-late': { reason: 'Called in to work tonight.', start: '28/10/2026', end: '28/10/2026', emergency: false },
    'new-invalid': { reason: 'Away with family for half term, back for training on Wed 04 Nov.', start: '30/10/2026', end: '29/10/2026', emergency: false },
};
const today = '28/10/2026';
const fullViewer: Viewer = { seesReasons: true };

function Loas({ view, phone, viewer, onFilters }: { view: LoaView; phone: boolean; viewer: Viewer; onFilters: (filters: LoaFilters) => void }) {
    const base = '/personnel/loas';
    const noop = () => {};
    return <>
        <LoaToolbar filters={view.bar} newHref={`${base}/new`} onChange={onFilters} />
        <span className="p1gmt">All dates and times are in GMT</span>
        {view.head ? <div className="qhd"><b>{view.head.text}</b><span className="qct">{view.head.count}</span></div> : null}
        {view.empty ? <NoMatches text={`No current or future LOAs match ${view.bar.filter}`} onClear={() => onFilters({ ...view.bar, filter: '' })} /> : null}
        {view.gantt ? <LoaGantt gantt={view.gantt} viewer={viewer} base={base} onDelete={noop} /> : null}
        {view.strips ? <LoaStrips strips={view.strips} viewer={viewer} base={base} onDelete={noop} /> : null}
        {view.empty ? <section className="p4sec"><div className="p4sh"><h3>Past</h3></div><NoMatches text={`No past LOAs match ${view.bar.filter}`} onClear={() => onFilters({ ...view.bar, filter: '' })} /></section> : null}
        {view.past ? <PastLoas rows={view.past} phone={phone} /> : null}
    </>;
}

export function Personnel({ view, width = window.innerWidth, viewer = fullViewer, onSubmit = () => {} }: { view: PersonnelView; width?: number; viewer?: Viewer; onSubmit?: (values: LoaForm) => void }) {
    const board = personnelBoard(view, width);
    const phone = board.layout === 'phone';
    const [, setFilters] = useState<LoaFilters | null>(null);
    const form = loaForms[view];
    const overlay = form ? <NewLoaDialog initial={form} today={today} closeHref="/personnel/loas" phone={phone} onSubmit={onSubmit} /> : undefined;
    const tab = viewTabs[view];
    const kind = tab === 'loas' ? 'loas' : tab;
    return <PersonnelFrame frame={board} tab={tab} kind={kind} overlay={overlay}>
        {tab === 'roster' ? <Roster members={data.roster} phone={phone} /> : null}
        {tab === 'discharges' ? <Discharges people={data.discharges as Discharged[]} phone={phone} viewer={viewer} initialOpen={view === 'discharge-open' ? 'Ruben.P' : null} /> : null}
        {tab === 'loas' ? <Loas view={views[board.id]} phone={phone} viewer={viewer} onFilters={setFilters} /> : null}
    </PersonnelFrame>;
}
