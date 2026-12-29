import { useId } from 'react';
import { Combobox, type ComboOption } from '../../../ui/combobox';

export type Option = ComboOption;

export function ChipPicker({ label, placeholder, options, loading, value, onChange, disabled = false }: { label: string; placeholder: string; options: Option[]; loading: boolean; value: string[]; onChange: (value: string[]) => void; disabled?: boolean }) {
    const id = useId();
    return <div className="cf">
        <label htmlFor={id}>{label}</label>
        <Combobox multiple disabled={disabled} id={id} label={label} placeholder={placeholder} options={options} loading={loading} value={value} onChange={onChange} className="chips cmdreq-pick" listClassName="cmdreq-options" />
    </div>;
}
