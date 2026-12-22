import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useDismiss } from './use-dismiss';
import { usePhone } from '../../shell/use-phone';
import { RequestForm, type FooterState } from './request-form';
import { kindLabel, requestKinds, type RequestKind } from './request-kinds';
import { TrainingForm } from './training-form';
import './cmd-requests-dialog.css';

export type NewRequestProps = { kind?: RequestKind; memberIds?: string[]; onClose: () => void; onCreated?: () => void };

function Form({ kind, memberIds, onDone, phone, footer }: { kind: RequestKind; memberIds: string[]; onDone: () => void; phone: boolean; footer: (state: FooterState) => React.ReactNode }) {
    return kind === 'training'
        ? <TrainingForm key={kind} memberIds={memberIds} onDone={onDone} footer={footer} phone={phone} />
        : <RequestForm key={kind} kind={kind} memberIds={memberIds} onDone={onDone} footer={footer} />;
}

const submitButton = (state: FooterState, wide: boolean) => <button type="submit" form={state.formId} className={`${state.danger ? 'gred' : 'gd'}${wide ? ' wide' : ''}`} disabled={state.disabled}>{state.pending ? <i className="app-spin sm" aria-hidden="true" /> : null}{state.label}</button>;

function DesktopDialog({ kind: initial, memberIds, onClose, onDone }: { kind: RequestKind; memberIds: string[]; onClose: () => void; onDone: () => void }) {
    const [kind, setKind] = useState(initial);
    const ref = useDismiss<HTMLDivElement>(onClose);
    return <div className="cmdreq-modal">
        <div className="ovl" onClick={onClose} />
        <div className={`dlg3${kind === 'training' ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label="New request" ref={ref} tabIndex={-1}>
            <div className="dh"><h2 className="ttl3">New request</h2><span className="f" /><button type="button" className="ib" aria-label="Close" onClick={onClose}><i className="mi" aria-hidden="true">close</i></button></div>
            <div className="nr2">
                <div className="rail" role="tablist" aria-label="Request type" aria-orientation="vertical">{requestKinds.map(item => <button type="button" role="tab" aria-selected={item.kind === kind} className={item.kind === kind ? 'on' : ''} style={{ '--tc': item.colour } as CSSProperties} key={item.kind} onClick={() => setKind(item.kind)}><i className="mi" aria-hidden="true">{item.icon}</i>{item.label}</button>)}</div>
                <Form kind={kind} memberIds={memberIds} onDone={onDone} phone={false} footer={state => <div className="dft2"><button type="button" className="gb" onClick={onClose}>Cancel</button><span className="f" />{submitButton(state, false)}</div>} />
            </div>
        </div>
    </div>;
}

function PhoneDialog({ kind: initial, memberIds, onClose, onDone }: { kind?: RequestKind; memberIds: string[]; onClose: () => void; onDone: () => void }) {
    const [kind, setKind] = useState<RequestKind | undefined>(initial);
    const back = () => initial || !kind ? onClose() : setKind(undefined);
    const ref = useDismiss<HTMLDivElement>(back);
    return <div className="cmdreq-full" role="dialog" aria-modal="true" aria-label={kind ? kindLabel(kind) : 'New request'} ref={ref} tabIndex={-1}>
        <div className="fsh"><button type="button" className="ib" aria-label={kind && !initial ? 'Back' : 'Close'} onClick={back}><i className="mi" aria-hidden="true">{kind && !initial ? 'arrow_back' : 'close'}</i></button><h2 className="ttl3">{kind ? kindLabel(kind) : 'New request'}</h2></div>
        {kind ? <Form kind={kind} memberIds={memberIds} onDone={onDone} phone footer={state => <div className="fsf">{submitButton(state, true)}</div>} />
            : <div className="tl2">{requestKinds.map(item => <button type="button" className="lrow f42" key={item.kind} onClick={() => setKind(item.kind)}><i className="mi" style={{ color: item.colour }} aria-hidden="true">{item.icon}</i><span className="f">{item.label}</span><i className="mi" aria-hidden="true">chevron_right</i></button>)}</div>}
    </div>;
}

export function NewRequestDialog({ kind, memberIds = [], onClose, onCreated }: NewRequestProps) {
    const phone = usePhone();
    const onDone = () => { onClose(); onCreated?.(); };
    return createPortal(<div className="cmdreq-layer">{phone
        ? <PhoneDialog kind={kind} memberIds={memberIds} onClose={onClose} onDone={onDone} />
        : <DesktopDialog kind={kind ?? 'rank'} memberIds={memberIds} onClose={onClose} onDone={onDone} />}</div>, document.body);
}
