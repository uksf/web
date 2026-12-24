import type { ReactNode } from 'react';
import type { DialogButton, DialogTone } from '../dialog-types';
import { DialogActions, DialogFrame } from './dialog-frame';

export type MessageDialogProps = {
    title: ReactNode;
    body?: ReactNode;
    detail?: ReactNode;
    icon?: string;
    tone?: DialogTone;
    closeLabel?: string;
    recoveryLabel?: string;
    actions?: DialogButton[];
    open?: boolean;
    scrim?: boolean;
    interactive?: boolean;
    onClose?: () => void;
    onRecovery?: () => void;
};

export function MessageDialog({ title, body, detail, icon = 'check_circle', tone = 'gold', closeLabel = 'Close', recoveryLabel, actions, open = true, scrim = false, interactive = false, onClose, onRecovery }: MessageDialogProps) {
    if (!open) return null;
    const buttons = actions ?? (recoveryLabel
        ? [{ tone: 's' as const, label: closeLabel }, { tone: 'p' as const, label: recoveryLabel }]
        : [{ tone: 'p' as const, label: closeLabel }]);
    const click = (label: string) => label === recoveryLabel ? onRecovery : onClose;
    return <DialogFrame title={title} icon={icon} tone={tone} scrim={scrim} interactive={interactive} onDismiss={onClose}>
        {body ? <p>{body}</p> : null}
        {detail ? <pre>{detail}</pre> : null}
        <DialogActions actions={buttons.map(button => ({ ...button, onClick: click(button.label) }))} />
    </DialogFrame>;
}
