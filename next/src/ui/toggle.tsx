import { type KeyboardEvent, useState } from 'react';

export function Toggle({ className, label, checked, onChange }: { className: string; label: string; checked: boolean; onChange?: (checked: boolean) => void }) {
    const [on, setOn] = useState(checked);
    const flip = () => { setOn(!on); onChange?.(!on); };
    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        flip();
    };
    return <span className={on ? `${className} on` : className} role="switch" aria-checked={on} aria-label={label} tabIndex={0} onClick={flip} onKeyDown={onKeyDown} />;
}
