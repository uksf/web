import { useState } from 'react';
import { Select as SharedSelect } from './select';

export function Select({ label, options, initial = '', onChange, avatar = false }: { label: string; options: string[]; initial?: string; onChange?: (value: string) => void; avatar?: boolean }) {
    const [value, setValue] = useState(initial);
    return <SharedSelect label={label} options={options} value={value} onChange={next => { setValue(next); onChange?.(next); }} className={`inp2${avatar ? ' dd2' : ''}`}>{avatar ? <><span className="avs">{value.split('.').slice(1).reverse().map(part => part[0]).join('')}</span>{value || label}</> : <span className={value ? 'v' : ''}>{value || label}</span>}<span className="f" /><i className="mi">expand_more</i></SharedSelect>;
}
