import { useId, type FormEvent, type ReactNode } from 'react';
import { useDialogFocus } from '../../../ui/dialog-frame';
import { Layer } from './frame';

export function ModpackDialog({
    title,
    icon,
    tone = 'gold',
    description,
    onClose,
    onSubmit,
    children,
    footer
}: {
    title: string;
    icon: string;
    tone?: string;
    description?: string;
    onClose: () => void;
    onSubmit?: () => void;
    children?: ReactNode;
    footer: ReactNode;
}) {
    const id = useId();
    const ref = useDialogFocus(true, onClose);
    const submit = (event: FormEvent) => {
        event.preventDefault();
        onSubmit?.();
    };
    const body = (
        <>
            <span className={`qic ${tone}`}>
                <i className="qmi">{icon}</i>
            </span>
            <h3 id={id}>{title}</h3>
            {description ? <p>{description}</p> : null}
            {children}
            {footer}
        </>
    );
    return (
        <Layer onDismiss={onClose}>
            <div className="qdl qw" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref}>
                {onSubmit ? (
                    <form className="mpk-form" onSubmit={submit}>
                        {body}
                    </form>
                ) : (
                    body
                )}
            </div>
        </Layer>
    );
}

export function Checkbox({ label, checked, onChange, disabled = false }: { label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
    return (
        <span
            className={`bx${checked ? ' on' : ''}${disabled ? ' off' : ''}`}
            role="checkbox"
            aria-label={label}
            aria-checked={checked}
            aria-disabled={disabled || undefined}
            tabIndex={disabled ? -1 : 0}
            onClick={() => {
                if (!disabled) onChange(!checked);
            }}
            onKeyDown={(event) => {
                if (event.key === ' ' && !disabled) {
                    event.preventDefault();
                    onChange(!checked);
                }
            }}
        >
            {checked ? <i className="qmi">check</i> : null}
        </span>
    );
}
