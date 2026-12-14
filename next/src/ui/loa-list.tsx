import { useState } from 'react';
import { Select, type SelectOption } from './select';
import { Status } from './loa-gantt';

export type PastLoa = { from: string; to: string; name: string; status: string };
export type LoaFilters = { people: string; dates: string; filter: string; date: string | null };

const peopleOptions: SelectOption[] = [{ value: 'all', label: 'All' }, { value: 'mine', label: 'Mine' }, { value: 'unit', label: 'My unit' }];
const dateOptions: SelectOption[] = [{ value: 'all', label: 'All dates' }, { value: 'next-op', label: 'Next op' }, { value: 'next-training', label: 'Next training' }, { value: 'date', label: 'Select date' }];
const valueOf = (options: SelectOption[], label: string) => options.find(option => option.label === label)?.value ?? options[0].value;

export function Pager({ text }: { text: string }) {
    return <span className="p1pg"><span className="k2">{text}</span><button type="button" className="ib gb" aria-label="Previous page"><i className="mi">chevron_left</i></button><button type="button" className="ib gb" aria-label="Next page"><i className="mi">chevron_right</i></button></span>;
}

export function TextHost({ className, icon, label, placeholder = '', value, valueClass, onChange }: { className: string; icon: string; label: string; placeholder?: string; value: string; valueClass?: string; onChange: (value: string) => void }) {
    return <span className={className}><i className="mi">{icon}</i><input className={value ? valueClass : undefined} aria-label={label} placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} /></span>;
}

export function LoaToolbar({ filters, newHref, onChange }: { filters: LoaFilters; newHref: string; onChange: (filters: LoaFilters) => void }) {
    const [state, setState] = useState(filters);
    const set = (patch: Partial<LoaFilters>) => { const next = { ...state, ...patch }; setState(next); onChange(next); };
    const option = (icon: string) => (item: SelectOption) => <><i className="mi">{icon}</i>{item.label}<i className="mi">arrow_drop_down</i></>;
    return <div className="p1bar">
        <a href={newHref} className="gd">New LOA</a><span className="f" />
        <TextHost className="inp2 p1f" icon="search" label="Filter LOAs" placeholder="Filter" value={state.filter} valueClass="qtyped" onChange={filter => set({ filter })} />
        <Select label="People" className="gb" options={peopleOptions} value={valueOf(peopleOptions, state.people)} onChange={value => set({ people: peopleOptions.find(item => item.value === value)!.label })} render={option('people_outline')} />
        <Select label="Dates" className="gb" options={dateOptions} value={valueOf(dateOptions, state.dates)} onChange={value => set({ dates: dateOptions.find(item => item.value === value)!.label })} render={option('calendar_view_month')} />
        {state.date !== null ? <TextHost className="inp2 qdp" icon="event" label="Date" value={state.date} onChange={date => set({ date })} /> : null}
    </div>;
}

export function PastLoas({ rows, phone }: { rows: PastLoa[]; phone: boolean }) {
    const dates = (row: PastLoa) => <span className="p4d">{row.from}<span className="mi">east</span>{row.to}</span>;
    return <section className="p4sec"><div className="p4sh"><h3>Past</h3><span className="f" /><Pager text="1 - 15 of 1284" /></div><div className="pn p4list">{rows.map(row => phone
        ? <div className="p4r" key={row.name}><div className="p4l1"><b>{row.name}</b><span className="f" /><Status status={row.status} /></div><div className="p4l2">{dates(row)}</div></div>
        : <div className="p4r" key={row.name}><span className="mi">expand_more</span>{dates(row)}<span className="qpn"><b>{row.name}</b></span><span className="f" /><Status status={row.status} /></div>)}</div></section>;
}

export function NoMatches({ text, onClear }: { text: string; onClear: () => void }) {
    return <div className="pn"><div className="est sm"><i className="mi">filter_alt_off</i><b>{text}</b><button type="button" className="b2c" onClick={onClear}>Clear filter</button></div></div>;
}
