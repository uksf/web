import { Select as SharedSelect } from './select';

export function Select({ label, options, value, placeholder = 'Select', onChange, className = '' }: { label: string; options: string[]; value: string; placeholder?: string; onChange: (value: string) => void; className?: string }) {
    return <SharedSelect label={label} options={options} value={value} onChange={onChange} className={className}>{value || placeholder}<span className="f" /><i className="mi">arrow_drop_down</i></SharedSelect>;
}
