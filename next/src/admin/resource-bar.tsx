import { Select } from '../ui/select';
import { ranges, recordedRuns, type Range } from './resource-fixture';

export function RangeChips({ range, onRange, className }: { range?: Range; onRange: (range: Range) => void; className: string }) {
    return <div className={className}>{ranges.map(name => <button type="button" className={name === range ? 'on' : ''} aria-pressed={name === range} onClick={() => onRange(name)} key={name}>{name}</button>)}</div>;
}

export function RunPicker({ run, onRun }: { run: string; onRun: (run: string) => void }) {
    return <Select className={run ? 'sel' : 'sel ph'} value={run} options={recordedRuns} onChange={onRun} label="Recorded run"><span className="f">{run || 'Recorded run'}</span><i className="mi">arrow_drop_down</i></Select>;
}

export const alertCounts = (red: number, amber: number) => <><span className={red ? 'pl red' : 'pl grey'}>{`${red} red`}</span>{' '}<span className="pl amber">{`${amber} amber`}</span></>;
