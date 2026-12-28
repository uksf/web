import { Select } from '../../../ui/select';

export type PickOption = { value: string; label: string };

export function ChipPicker({ label, placeholder, options, selected, onChange }: { label: string; placeholder: string; options: PickOption[]; selected: string[]; onChange: (values: string[]) => void }) {
    const names = new Map(options.map(option => [option.value, option.label]));
    const available = options.filter(option => !selected.includes(option.value));
    return <>
                <div className="cf"><label>{label}</label><Select label={placeholder} options={available} value="" onChange={value => onChange([...selected, value])} className="inp2"><span>{placeholder}</span>
            <span className="f" /><i className="mi">expand_more</i></Select></div>
                {selected.length ? <div className="chs">{selected.map(value => <span className="chp" key={value}>{names.get(value) ?? value}<button type="button"
                    className="mi" aria-label={`Remove ${names.get(value) ?? value}`} onClick={() => onChange(selected.filter(item => item !== value))} data-tip="Remove">close</button>
            </span>)}</div> : null}
    </>;
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
        return <label className="cbx"><button type="button" role="checkbox" aria-checked={checked} aria-label={label} className={`ck${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
        <i className="mi">{checked ? 'check' : ''}</i></button><span>{label}</span></label>;
}
