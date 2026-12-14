import { ConfirmDialog } from './confirm-dialog';

export type ConnectPromptProps = {
    service?: string;
    icon?: string;
    body?: string;
    open?: boolean;
    scrim?: boolean;
    interactive?: boolean;
    onConnect?: () => void;
    onLater?: () => void;
};

export function ConnectPrompt({ service = 'TeamSpeak', icon = 'headset_mic', body = 'Your account has no TeamSpeak connected. You need it to get your groups on the server', open = true, scrim = true, interactive = false, onConnect, onLater }: ConnectPromptProps) {
    return <ConfirmDialog title={`Connect ${service}`} body={body} icon={icon} tone="gold" cancelLabel="Later" confirmLabel={`Connect ${service}`} open={open} scrim={scrim} interactive={interactive} onConfirm={onConnect} onCancel={onLater} />;
}
