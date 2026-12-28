import { useId, type FormEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from '../../../ui/dialog-frame';

type DialogProps = { title: string; sheet?: boolean; width?: number; onClose: () => void; onSubmit: () => void; head?: ReactNode; footer: ReactNode; children: ReactNode };

export function PersDialog({ title, sheet = false, width = 520, onClose, onSubmit, head, footer, children }: DialogProps) {
    const id = useId();
    const ref = useDialogFocus(true, onClose) as RefObject<HTMLDivElement>;
    const submit = (event: FormEvent) => { event.preventDefault(); onSubmit(); };
    const close = <button type="button" className="ib icb lg" aria-label="Close" onClick={onClose}><i className="mi">close</i></button>;
    const form = sheet
        ? <form className="nlx fs" onSubmit={submit}><div className="fsh">{close}<span className="ttl3" id={id}>{title}</span></div>{head}{children}<span className="f" />{footer}</form>
        : <form className="dlg3" style={{ width }} onSubmit={submit}><div className="dh"><span className="ttl3" id={id}>{title}</span><span className="f" />{close}</div>{head}{children}{footer}</form>;
    return createPortal(<div className="pers pers-layer">
        {sheet ? null : <div className="ovl" onClick={onClose} />}
        <div className={sheet ? 'pers-sheet' : 'pers-center'} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref}>{form}</div>
    </div>, document.body);
}
