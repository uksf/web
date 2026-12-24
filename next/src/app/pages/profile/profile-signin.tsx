import { useEffect, useRef, useState } from 'react';
import { createPasskey, forgetDevicePasskey, isPasskeyCancelled, rememberDevicePasskey, signalUnknownCredential } from '../../../core/passkey';
import { useCore } from '../../core-context';
import { askAdmin, serverSaid } from '../../messages';
import { isApiError, useApiQuery, useSetApiData } from '../../query';
import { ConfirmProfileDialog } from './profile-dialog';
import { longDate, type Passkey, type Passkeys } from './profile-data';

const passkeysPath = '/passkeys';

export const passkeysSupported = () => typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials;

function usedLabel(lastUsed: string | null, now: Date): string | null {
    if (!lastUsed) return null;
    return longDate(lastUsed) === longDate(now.toISOString()) ? 'Used today' : `Used ${longDate(lastUsed)}`;
}

function PasskeyMenu({ passkey, onRemove }: { passkey: Passkey; onRemove: () => void }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onClick = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
    }, [open]);
    return <div className="kmw" ref={ref}>
        <button type="button" className="mi km" aria-label={`${passkey.name} options`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>more_vert</button>
        {open ? <div className="kmn" role="menu"><button type="button" role="menuitem" onClick={() => { setOpen(false); onRemove(); }}><i className="mi" aria-hidden="true">delete_outline</i>Remove passkey</button></div> : null}
    </div>;
}

const passkeyIcons: Record<string, string> = {
    'iCloud Keychain': 'laptop_mac',
    'Windows Hello': 'laptop_windows',
    'Google Password Manager': 'shield',
    Bitwarden: 'shield',
    '1Password': 'shield'
};
const passkeyIcon = (name: string) => passkeyIcons[name] ?? 'key';

export function SignInCard({ onChangePassword }: { onChangePassword: () => void }) {
    const { api, messages } = useCore();
    const query = useApiQuery<Passkeys>(passkeysPath);
    const setData = useSetApiData();
    const [pending, setPending] = useState(false);
    const [removing, setRemoving] = useState<Passkey | null>(null);
    const supported = passkeysSupported();
    const now = new Date();
    const passkeys = query.data?.passkeys ?? [];
    const update = (change: (list: Passkey[]) => Passkey[]) => setData<Passkeys>(passkeysPath, current => ({ hasPassword: current?.hasPassword ?? true, passkeys: change(current?.passkeys ?? []) }));
    const add = async () => {
        setPending(true);
        try {
            const passkey = await api.request<Passkey>('POST', passkeysPath, await createPasskey(api, '/passkeys/options', {}));
            rememberDevicePasskey();
            update(list => [...list, passkey]);
        } catch (error) {
            if (error instanceof DOMException && error.name === 'InvalidStateError') messages.attention('This device or password manager already has a UKSF passkey');
            else if (!isPasskeyCancelled(error)) messages.failed('The passkey was not created', { body: serverSaid(isApiError(error) ? error.error : undefined, askAdmin) });
        } finally {
            setPending(false);
        }
    };
    const remove = (passkey: Passkey) => {
        setRemoving(null);
        api.request('DELETE', `${passkeysPath}/${encodeURIComponent(passkey.id)}`).then(() => {
            const left = update(list => list.filter(item => item.id !== passkey.id));
            if (!left?.passkeys.length) forgetDevicePasskey();
            signalUnknownCredential(passkey.credentialId);
        }, (error: unknown) => messages.failed('The passkey was not removed', { body: serverSaid(isApiError(error) ? error.error : undefined, askAdmin), recovery: { label: 'Try again', run: () => remove(passkey) } }));
    };
    return <section className="pn" aria-labelledby="sign-in-title">
        <h2 id="sign-in-title">Sign-in</h2>
        <div className="kr"><span className="ki"><i className="mi" aria-hidden="true">password</i></span><div className="tx"><b>Password</b><span>{query.data ? query.data.hasPassword ? 'Set' : 'Not set' : ' '}</span></div><button type="button" className="btn q sm" onClick={onChangePassword}>Change</button></div>
        <div className="sbh">Passkeys</div>
        {query.isError ? <div className="ke eic"><i className="mi" aria-hidden="true">cloud_off</i>Passkeys did not load</div> : null}
        {query.data && !passkeys.length ? <div className="ke eic"><i className="mi" aria-hidden="true">key</i>No passkeys yet</div> : null}
        {passkeys.map(passkey => <div className="kr" key={passkey.id}><span className="ki"><i className="mi" aria-hidden="true">{passkeyIcon(passkey.name)}</i></span><div className="tx"><b>{passkey.name}</b><span>{`Added ${longDate(passkey.created)}`}</span></div>{usedLabel(passkey.lastUsed, now) ? <em className="ku">{usedLabel(passkey.lastUsed, now)}</em> : null}<PasskeyMenu passkey={passkey} onRemove={() => setRemoving(passkey)} /></div>)}
        {supported ? <button type="button" className="btn q sm wide" disabled={pending} onClick={() => void add()}><i className="mi" aria-hidden="true">add</i>Add a passkey</button> : <div className="ke eic"><i className="mi" aria-hidden="true">block</i>This browser does not support passkeys</div>}
        {removing ? <ConfirmProfileDialog destructive icon="delete_outline" title={`Remove the passkey '${removing.name}'?`} body="It will no longer sign you in. If it still shows in your device or password manager, delete it there too" confirmLabel="Remove passkey" onConfirm={() => remove(removing)} onClose={() => setRemoving(null)} /> : null}
    </section>;
}
