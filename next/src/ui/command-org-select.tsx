import { Select } from './select';
import './command-org-select.css';

export function CommandOrgSelect({ id, value, options, onChange }: { id: string; value: string; options: string[]; onChange: (value: string) => void }) {
    return <Select id={id} value={value} options={options} onChange={onChange} className="val" />;
}
