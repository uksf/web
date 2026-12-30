import type { DialogTone } from '../dialog-types';
import { DialogActions, DialogFrame } from './dialog-frame';

export type ConfirmDialogProps = {
    title: string;
    body: string;
    icon?: string;
    tone?: DialogTone;
    cancelLabel?: string;
    confirmLabel: string;
    confirmTone?: 'p' | 'r';
    destructive?: boolean;
    open?: boolean;
    scrim?: boolean;
    interactive?: boolean; busy?: boolean;
    onConfirm?: () => void;
    onCancel?: () => void;
};

export function ConfirmDialog({ title, body, icon, tone, cancelLabel = 'Cancel', confirmLabel, confirmTone, destructive = false, open = true, scrim = false, interactive = false, busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
    if (!open) return null;
    return <DialogFrame title={title} icon={icon ?? (destructive ? 'delete_outline' : 'help_outline')} tone={tone ?? (destructive ? 'red' : 'gold')} scrim={scrim} interactive={interactive} onDismiss={onCancel}>
        <p>{body}</p>
        <DialogActions actions={[{ label: cancelLabel, tone: 's', onClick: onCancel }, { label: confirmLabel, tone: confirmTone ?? (destructive ? 'r' : 'p'), busy, onClick: onConfirm }]} />
    </DialogFrame>;
}
