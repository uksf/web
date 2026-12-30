import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { Select } from '../../../ui/select';
import { useHub } from '../../hubs';
import { useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { CancelButton, DialogButtons, ProfileDialog } from './profile-dialog';

export type TeamspeakClient = { clientDbId: number; clientName: string; connected?: boolean };
type Step = 'select' | 'code' | 'success' | 'failure';

const onlinePath = '/teamspeak/online';

export function clientLabel(client: TeamspeakClient, identities: number[]): string {
    return identities.includes(client.clientDbId) ? `${client.clientName} (Already connected to this account)` : client.clientName;
}

export function TeamspeakDialog({ accountId, identities, onClose }: { accountId: string; identities: number[]; onClose: () => void }) {
    const clients = useApiQuery<TeamspeakClient[]>(onlinePath, { staleTime: 0 });
    const setData = useSetApiData();
    useHub('teamspeakClients', { ReceiveClients: next => setData<TeamspeakClient[]>(onlinePath, () => next as TeamspeakClient[]) }, () => void clients.refetch());
    const [step, setStep] = useState<Step>('select');
    const [selected, setSelected] = useState('');
    const [code, setCode] = useState('');
    const [error, setError] = useState('Unknown error. Please try again');
    const { api } = useCore();
    const requestCode = useMutation<unknown, ApiError, string>({ mutationFn: id => api.request('GET', `/teamspeak/${encodeURIComponent(id)}`) });
    const connect = useApiMutation<{ code: string }>('POST', `/accounts/${encodeURIComponent(accountId)}/teamspeak/${encodeURIComponent(selected)}`);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const list = clients.data ?? [];
    const options = list.map(client => ({ value: String(client.clientDbId), label: clientLabel(client, identities) }));
    const canRequest = !!selected && list.length > 0 && !requestCode.isPending;
    const submitCode = () => {
        if (!canRequest) return;
        requestCode.mutate(selected, { onSuccess: () => setStep('code') });
    };
    const changeCode = (value: string) => {
        setCode(value);
        clearTimeout(timer.current);
        const trimmed = value.trim();
        if (trimmed.length !== 24 || connect.isPending) return;
        timer.current = setTimeout(() => connect.mutate({ code: trimmed }, {
            onSuccess: () => setStep('success'),
            onError: failure => { setError(failure.error); setCode(''); setStep('failure'); }
        }), 100);
    };
    if (step === 'success' || step === 'failure') {
        const failed = step === 'failure';
        return <ProfileDialog icon={failed ? 'error_outline' : 'check'} tone={failed ? 'red' : 'green'} title={failed ? 'TeamSpeak did not connect' : 'TeamSpeak connected'} onClose={onClose}>
            <p data-feedback-secret={failed ? true : undefined}>{failed ? error : 'Your TeamSpeak name now updates with your rank and role'}</p>
            <DialogButtons><CancelButton label="Close" onClick={onClose} />{failed ? <button type="button" className="btn sm" onClick={() => { setSelected(''); setStep('select'); }}>Try again</button> : null}</DialogButtons>
        </ProfileDialog>;
    }
    if (step === 'code') {
        return <ProfileDialog icon="headset_mic" title="Connect TeamSpeak" onClose={onClose}>
            <p>Paste the code from the message we sent you in TeamSpeak. It connects as soon as the code is complete</p>
            <div className="fld"><label htmlFor="teamspeak-code">Enter confirmation code</label><input id="teamspeak-code" data-feedback-secret className="inp" autoComplete="off" value={code} onChange={event => changeCode(event.target.value)} /></div>
            <p className="sm">No message? Go back and choose your own name</p>
            <DialogButtons><CancelButton onClick={onClose} /></DialogButtons>
        </ProfileDialog>;
    }
    return <ProfileDialog icon="headset_mic" title="Connect TeamSpeak" onClose={onClose} onSubmit={submitCode}>
        <p>Join our TeamSpeak at <a href="ts3server://uk-sf.co.uk">uk-sf.co.uk</a>, then choose your name. We send a code to that name</p>
        <p className="warn">Choose your own name, or the code goes to someone else</p>
        <div className="fld"><label id="teamspeak-name">TeamSpeak name</label>
            <Select className="inp" listClassName="prof-list" label="TeamSpeak name" options={options} value={selected} onChange={setSelected}>{options.find(option => option.value === selected)?.label ?? <span className="ph">{list.length ? 'Select your TeamSpeak name' : clients.isPending ? 'Loading names' : 'TeamSpeak service not connected'}</span>}<i className="dd" aria-hidden="true">expand_more</i></Select>
        </div>
        {requestCode.error ? <p data-feedback-secret className="err" role="alert">{requestCode.error.error}</p> : null}
        <DialogButtons><CancelButton onClick={onClose} /><BusyButton busy={requestCode.isPending} className="btn sm" type="submit" disabled={!canRequest}>Request Code</BusyButton></DialogButtons>
    </ProfileDialog>;
}
