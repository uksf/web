import { Home } from './home';
import { confirmationCatalog } from './dialogs-confirmations';
import { messageCatalog } from './dialogs-messages';
import { ConnectPrompt } from './ui/connect-prompt';
import { DialogCatalogView } from './ui/dialog-catalog';
import { MessageDialog } from './ui/message-dialog';
import { ConfirmDialog } from './ui/confirm-dialog';
import { PhoneHome } from './ui/phone-home';
import { MissionsPage } from './ui/missions-page';
import { UpdateBanner } from './ui/update-banner';
import { homeSpec } from './home-boards';
import './ui/dialog.css';

const phone = homeSpec('Mobile-12-Phone-Home');

export function DialogsPage({ id }: { id: string }) {
    if (id === 'Dialogs-3-Confirmations') return <Home overlay={{ frameH: 3450, bodyH: 3386, sandW: 1440, sandH: 3450, mark: 'dialogs', node: <DialogCatalogView catalog={confirmationCatalog} kind="confirm" /> }} />;
    if (id === 'Dialogs-4-Messages') return <Home overlay={{ frameH: 3020, bodyH: 2956, sandW: 1440, sandH: 3020, mark: 'dialogs', node: <DialogCatalogView catalog={messageCatalog} kind="message" /> }} />;
    if (id === 'Dialogs-6-Connect-TeamSpeak-prompt') return <Home overlay={{ frameH: 900, bodyH: 836, sandW: 1440, sandH: 900, mark: 'dialogs', node: <ConnectPrompt /> }} />;
    if (id === 'Mobile-125-Phone-Confirmation') return <PhoneHome spec={phone} frameH={812} sandH={812} overlay={<ConfirmDialog title="Delete the LOA for Pte.Ellingham.O?" body="From 4 Dec 2026 to 11 Dec 2026. This cannot be undone" icon="delete_outline" destructive confirmLabel="Delete LOA" scrim />} />;
    if (id === 'Mobile-126-Phone-Message') return <PhoneHome spec={phone} frameH={812} sandH={812} overlay={<MessageDialog title="Could not save" body="The server said: That name is already in use" icon="error_outline" tone="red" scrim />} />;
    if (id === 'Mobile-127-Phone-Connect') return <PhoneHome spec={phone} frameH={812} sandH={812} overlay={<ConnectPrompt />} />;
    if (id === 'Mobile-131-Phone-New-version') return <PhoneHome spec={phone} frameH={812} sandH={812} headerExtra={<UpdateBanner compact />} />;
    return <Home overlay={{ frameH: 1180, bodyH: 1116, sandW: 1440, sandH: 1180, sand: 'page-validation', mark: 'validation', nav: 'Operations', main: <MissionsPage /> }} />;
}
