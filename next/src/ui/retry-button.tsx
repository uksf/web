import { useState, type ReactNode } from 'react';
import { BusyButton } from './busy-button';

type RetryButtonProps = { className?: string; label?: string; onRetry: () => unknown; children: ReactNode };

export function RetryButton({ className, label, onRetry, children }: RetryButtonProps) {
    const [busy, setBusy] = useState(false);
    const retry = async () => {
        setBusy(true);
        try {
            await onRetry();
        } finally {
            setBusy(false);
        }
    };
    return <BusyButton type="button" className={className} busy={busy} aria-label={label} title={label} onClick={() => void retry()}>{children}</BusyButton>;
}
