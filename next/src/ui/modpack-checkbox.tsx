import { useState } from 'react';

export function ModpackCheckbox({ label, checked, onChange }: { label: string; checked?: boolean; onChange?: (checked: boolean) => void }) {
    const [value, setValue] = useState(checked ?? false);
    const toggle = () => { const next = !value; setValue(next); onChange?.(next); };
    return <span className={`bx${value ? ' on' : ''}`} role="checkbox" aria-label={label} aria-checked={value} tabIndex={0} onClick={toggle} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); toggle(); } }}>{value && <i className="qmi">check</i>}</span>;
}
