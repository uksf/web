import { createContext, useContext, useEffect, type ComponentType } from 'react';
import { createPortal } from 'react-dom';

export type MemberRequestKind = 'rank' | 'role' | 'transfer' | 'medic' | 'training';
export type MemberRequest = { kind: MemberRequestKind; memberIds: string[] };
export type NewRequestDialogProps = { kind: MemberRequestKind; memberIds: string[]; onClose: () => void; onCreated?: () => void };

const labels: Record<MemberRequestKind, string> = { rank: 'Promote or demote', role: 'Assign role', transfer: 'Transfer', medic: 'Medic attachment', training: 'Update training' };

function NewRequestPlaceholder({ kind, onClose }: NewRequestDialogProps) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);
    return createPortal(<div className="command-org app-command-layer">
        <div className="ovl" onClick={onClose} />
        <div className="dlg3 cc" role="dialog" aria-modal="true" aria-labelledby="command-new-request-title" data-testid="new-request-placeholder">
            <h3 id="command-new-request-title">New request</h3>
            <div className="dbd"><p className="cbd"><b>{labels[kind]}</b><br />The New request dialog from the Requests page opens here.</p></div>
            <div className="cft"><button type="button" className="gb" onClick={onClose}>Close</button></div>
        </div>
    </div>, document.body);
}

export const NewRequestDialogContext = createContext<ComponentType<NewRequestDialogProps>>(NewRequestPlaceholder);

export function NewRequestSlot({ request, onClose, onCreated }: { request: MemberRequest; onClose: () => void; onCreated?: () => void }) {
    const Dialog = useContext(NewRequestDialogContext);
    return <Dialog kind={request.kind} memberIds={request.memberIds} onClose={onClose} onCreated={onCreated} />;
}
