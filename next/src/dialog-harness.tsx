import { useState } from 'react';
import { ConfirmDialog } from './ui/confirm-dialog';
import { ConnectPrompt } from './ui/connect-prompt';
import { MessageDialog } from './ui/message-dialog';
import { UpdateBanner } from './ui/update-banner';
import { ValidationReport } from './ui/validation-report';

export function DialogHarness() {
    const [confirm, setConfirm] = useState(false);
    const [message, setMessage] = useState(false);
    const [connect, setConnect] = useState(false);
    const [status, setStatus] = useState('idle');
    const [report, setReport] = useState(true);
    return <main className="vh dialogs">
        <p data-testid="status">{status}</p>
        <button type="button" onClick={() => setConfirm(true)}>Open confirm</button>
        <button type="button" onClick={() => setMessage(true)}>Open message</button>
        <button type="button" onClick={() => setConnect(true)}>Open connect</button>
        <UpdateBanner />
        <UpdateBanner compact />
        {report ? <ValidationReport file="kr_iron_wake_4.Chernarus.pbo" warnings={[{ title: 'Warning', detail: 'Missing file' }]} onDismiss={() => { setReport(false); setStatus('dismissed'); }} /> : null}
        <ConfirmDialog open={confirm} interactive scrim title="Delete the LOA?" body="This cannot be undone" destructive confirmLabel="Delete LOA" onConfirm={() => { setConfirm(false); setStatus('confirmed'); }} onCancel={() => { setConfirm(false); setStatus('cancelled'); }} />
        <MessageDialog open={message} interactive scrim title="Could not save" body="That name is already in use" tone="red" icon="error_outline" onClose={() => { setMessage(false); setStatus('closed'); }} />
        <ConnectPrompt open={connect} interactive onConnect={() => { setConnect(false); setStatus('connected'); }} onLater={() => { setConnect(false); setStatus('later'); }} />
    </main>;
}
