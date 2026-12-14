import { ConfirmDialog } from './ui/confirm-dialog';
import { MessageDialog } from './ui/message-dialog';

export type WorkshopDialog = { kind: 'Delete' | 'Uninstall'; name: string } | { kind: 'error'; detail: string };

export function ModpackWorkshopDialog({ dialog, onClose, onRemove }: { dialog: WorkshopDialog | null; onClose: () => void; onRemove: (name: string) => void }) {
    if (!dialog) return null;
    return <div className="dialogs">{dialog.kind === 'error'
        ? <MessageDialog title="Download failed" body={dialog.detail} icon="error_outline" tone="red" scrim interactive onClose={onClose} />
        : <ConfirmDialog title={`${dialog.kind} ${dialog.name}?`} body={`${dialog.kind} ${dialog.name}?`} confirmLabel={dialog.kind} destructive scrim interactive onCancel={onClose} onConfirm={() => { onRemove(dialog.name); onClose(); }} />}</div>;
}
