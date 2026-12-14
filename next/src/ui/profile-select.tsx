import { Select as SharedSelect } from './select';

export function Select({ value, options, onChange, label, className }: { value: string; options: string[]; onChange: (value: string) => void; label: string; className?: string }) {
    return <SharedSelect label={label} options={options} value={value} onChange={onChange} className={className}>{value}<i className="dd">expand_more</i></SharedSelect>;
}
