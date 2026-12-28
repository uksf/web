import { Select, type SelectOption } from '../../../ui/select';
import { isoDay, parseIsoDay, shortDate, type Day } from './loa-dates';
import type { DateMode, LoaFilters, ViewMode } from './loa-data';
import { SearchField } from './personnel-frame';

const viewOptions: (SelectOption & { value: ViewMode; icon: string })[] = [{ value: 'all', label: 'All', icon: 'people_outline' }, { value: 'coc', label: 'My CoC', icon: 'people' }, { value: 'mine', label: 'Mine', icon: 'person' }];
const dateIcon = 'calendar_view_month';
const dateOptions: (SelectOption & { value: DateMode; icon: string })[] = [{ value: 'all', label: 'All dates', icon: dateIcon }, { value: 'nextOp', label: 'Next op', icon: dateIcon }, { value: 'nextTraining', label: 'Next training', icon: dateIcon }, { value: 'select', label: 'Select date', icon: dateIcon }];

function option(options: { value: string; icon: string }[]) {
    return (item: SelectOption) => <><i className="mi" aria-hidden="true">{options.find(entry => entry.value === item.value)?.icon}</i>{item.label}<i className="mi" aria-hidden="true">arrow_drop_down</i></>;
}

function DatePick({ day, onChange }: { day: Day; onChange: (day: Day) => void }) {
    return <label className="inp2 qdp"><i className="mi" aria-hidden="true">event</i><span className="qdv" aria-hidden="true">{shortDate(day)}</span><input type="date" aria-label="Select date" value={isoDay(day)} onClick={event => event.currentTarget.showPicker()} onChange={event => { const next = parseIsoDay(event.target.value); if (next !== null) onChange(next); }} /></label>;
}

export function LoaToolbar({ filters, filterText, today, onFilterText, onChange, onNew }: { filters: LoaFilters; filterText: string; today: Day; onFilterText: (value: string) => void; onChange: (patch: Partial<LoaFilters>) => void; onNew: () => void }) {
    return <div className="p1bar">
        <button type="button" className="gd" onClick={onNew}>New LOA</button>
        <span className="p1gmt">All dates and times are in GMT</span>
        <span className="f" />
        <SearchField label="Filter LOAs" placeholder="Filter" value={filterText} onChange={onFilterText} />
        <Select<ViewMode> label="People" className="gb" listClassName="pers-list" options={viewOptions} value={filters.view} onChange={view => onChange({ view })} render={option(viewOptions)} />
        <Select<DateMode> label="Dates" className="gb" listClassName="pers-list" options={dateOptions} value={filters.date} onChange={date => onChange({ date, day: date === 'select' ? today : null })} render={option(dateOptions)} />
        {filters.date === 'select' ? <DatePick day={filters.day ?? today} onChange={day => onChange({ day })} /> : null}
    </div>;
}
