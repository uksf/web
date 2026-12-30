import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import { createPasskey, forgetDevicePasskey, isPasskeyCancelled, rememberDevicePasskey, signalUnknownCredential } from '../../../core/passkey';
import { useCore } from '../../core-context';
import { askAdmin, serverSaid, useRetry } from '../../messages';
import { useApiQuery, useSetApiData } from '../../query';
import { ConfirmProfileDialog } from './profile-dialog';
import { longDate, type Passkey, type Passkeys, passkeysPath } from './profile-data';


export const passkeysSupported = () => typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials;

function usedLabel(lastUsed: string | null, now: Date): string | null {
    if (!lastUsed) return null;
    return longDate(lastUsed) === longDate(now.toISOString()) ? 'Used today' : `Used ${longDate(lastUsed)}`;
}

function PasskeyMenu({ passkey, removing, onRemove }: { passkey: Passkey; removing: boolean; onRemove: () => void }) {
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
        <BusyButton type="button" className="mi km icb" busy={removing} aria-label={`${passkey.name} options`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>more_vert</BusyButton>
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
    const [reloading, setReloading] = useState(false);
    const [asking, setAsking] = useState<string | null>(null);
    const [removing, setRemoving] = useState<string[]>([]);
    const retry = useRetry();
    const supported = passkeysSupported();
    const now = new Date();
    const passkeys = query.data?.passkeys ?? [];
    const asked = passkeys.find(item => item.id === asking);
    const update = (change: (list: Passkey[]) => Passkey[]) => setData<Passkeys>(passkeysPath, current => current && { ...current, passkeys: change(current.passkeys) });
    const add = async () => {
        setPending(true);
        try {
            const passkey = await api.request<Passkey>('POST', passkeysPath, await createPasskey(api, '/passkeys/options', {}));
            rememberDevicePasskey();
            if (!update(list => [...list, passkey])) void query.refetch();
        } catch (error) {
            if (error instanceof DOMException && error.name === 'InvalidStateError') messages.attention('This device or password manager already has a UKSF passkey');
            else if (!isPasskeyCancelled(error)) messages.failed('The passkey was not created', { body: serverSaid(error, askAdmin) });
        } finally {
            setPending(false);
        }
    };
    const remove = (passkey: Passkey) => {
        const again = retry(() => setAsking(passkey.id));
        setAsking(null);
        setRemoving(current => [...current, passkey.id]);
        api.request('DELETE', `${passkeysPath}/${encodeURIComponent(passkey.id)}`).then(() => {
            const left = update(list => list.filter(item => item.id !== passkey.id));
            if (left && !left.passkeys.length) forgetDevicePasskey();
            signalUnknownCredential(passkey.credentialId);
        }, (error: unknown) => messages.failed('The passkey was not removed', { body: serverSaid(error, askAdmin), recovery: again })).finally(() => setRemoving(current => current.filter(id => id !== passkey.id)));
    };
    return <section className="pn" aria-labelledby="sign-in-title">
        <h2 id="sign-in-title">Sign-in</h2>
        <div className="kr"><span className="ki"><i className="mi" aria-hidden="true">password</i></span><div className="tx"><b>Password</b><span>{query.data ? query.data.hasPassword ? 'Set' : 'Not set' : ' '}</span></div><button type="button" className="btn q sm" disabled={!query.data} onClick={onChangePassword}>Change</button></div>
        <div className="sbh">Passkeys</div>
        {(query.isError || reloading) && !query.data ? <><div className="ke eic"><i className="mi" aria-hidden="true">cloud_off</i>Your sign-in details did not load</div><BusyButton type="button" className="btn q sm wide" busy={reloading} onClick={() => { setReloading(true); void query.refetch().finally(() => setReloading(false)); }}><i className="mi" aria-hidden="true">refresh</i>Try again</BusyButton></> : null}
        {query.data && !passkeys.length ? <div className="ke eic"><i className="mi" aria-hidden="true">key</i>No passkeys yet</div> : null}
        {passkeys.map(passkey => <div className="kr" key={passkey.id}><span className="ki"><i className="mi" aria-hidden="true">{passkeyIcon(passkey.name)}</i></span><div className="tx"><b>{passkey.name}</b><span>{`Added ${longDate(passkey.created)}`}</span></div>{usedLabel(passkey.lastUsed, now) ? <em className="ku">{usedLabel(passkey.lastUsed, now)}</em> : null}<PasskeyMenu passkey={passkey} removing={removing.includes(passkey.id)} onRemove={() => setAsking(passkey.id)} /></div>)}
        {supported ? <BusyButton busy={pending} type="button" className="btn q sm wide" onClick={() => void add()}><i className="mi" aria-hidden="true">add</i>Add a passkey</BusyButton> : <div className="ke eic"><i className="mi" aria-hidden="true">block</i>This browser does not support passkeys</div>}
        {asked ? <ConfirmProfileDialog destructive icon="delete_outline" title={`Remove the passkey '${asked.name}'?`} body="It will no longer sign you in. If it still shows in your device or password manager, delete it there too" confirmLabel="Remove passkey" onConfirm={() => remove(asked)} onClose={() => setAsking(null)} /> : null}
    </section>;
}
