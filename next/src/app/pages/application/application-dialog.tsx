import { createPortal } from 'react-dom';
import { ConfirmDialog } from '../../../ui/confirm-dialog';

export type Confirmation = { title: string; body: string; confirmLabel: string; icon?: string; onConfirm: () => void };

export function ConfirmHost({ confirmation, onClose }: { confirmation: Confirmation | null; onClose: () => void }) {
    if (!confirmation) return null;
    const confirm = () => { onClose(); confirmation.onConfirm(); };
    return createPortal(<div className="dialogs app-dialogs" onClick={event => { if (event.target === event.currentTarget || (event.target instanceof Element && event.target.classList.contains('qscr'))) onClose(); }}>
        <ConfirmDialog title={confirmation.title} body={confirmation.body} icon={confirmation.icon} confirmLabel={confirmation.confirmLabel} scrim interactive onCancel={onClose} onConfirm={confirm} />
    </div>, document.body);
}
