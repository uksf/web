import { BusyButton } from '../../../ui/busy-button';
import { useId, useState } from 'react';
import { Select } from '../../../ui/select';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import { failure, teamspeakUrl, type ApplicantAccount } from './application-data';

export type TeamspeakClient = { clientDbId: number; clientName: string; connected?: boolean };

type Mode = { state: 'select' } | { state: 'code'; clientId: string } | { state: 'failed'; message: string };

function clientLabel(client: TeamspeakClient, mine: number[]): string {
    return mine.includes(client.clientDbId) ? `${client.clientName} (Already connected to this account)` : client.clientName;
}

export function TeamspeakConnect({ account, onConnected }: { account: ApplicantAccount; onConnected: () => void }) {
    const { api } = useCore();
    const codeId = useId();
    const nameId = useId();
    const setData = useSetApiData();
    const clients = useApiQuery<TeamspeakClient[]>('/teamspeak/online');
    useHub('teamspeakClients', { ReceiveClients: (list: unknown) => { if (Array.isArray(list)) setData<TeamspeakClient[]>('/teamspeak/online', () => list); } }, () => void clients.refetch());
    const [selected, setSelected] = useState('');
    const [mode, setMode] = useState<Mode>({ state: 'select' });
    const [code, setCode] = useState('');
    const [pending, setPending] = useState(false);
    const list = clients.data ?? [];
    const mine = account.teamspeakIdentities ?? [];
    const options = list.map(client => ({ value: String(client.clientDbId), label: clientLabel(client, mine) }));
    const chosen = options.find(option => option.value === selected);
    const canRequest = !!chosen && !pending;

    const request = () => {
        if (!canRequest) return;
        const clientId = selected;
        setPending(true);
        api.request('GET', `/teamspeak/${clientId}`).then(
            () => setMode({ state: 'code', clientId }),
            error => setMode({ state: 'failed', message: failure(error, 'Unknown error. Please try again') })
        ).finally(() => setPending(false));
    };
    const change = (value: string) => {
        setCode(value);
        const trimmed = value.trim();
        if (pending || trimmed.length !== 24 || mode.state !== 'code') return;
        setPending(true);
        api.request('POST', `/accounts/${account.id}/teamspeak/${mode.clientId}`, { code: trimmed }).then(() => {
            setPending(false);
            onConnected();
        }, error => {
            setPending(false);
            setCode('');
            setMode({ state: 'failed', message: failure(error, 'Unknown error. Please try again') });
        });
    };

    if (mode.state === 'failed') return <section className="pn frm">
        <div className="tx"><p className="warn">TeamSpeak failed to connect</p><p data-feedback-secret>{mode.message}</p></div>
        <div><button type="button" className="btn q" onClick={() => setMode({ state: 'select' })}>Close</button></div>
    </section>;
    if (mode.state === 'code') return <section className="pn frm">
        <div className="tx"><p>Paste the confirmation code from the message sent to you in TeamSpeak into the box below</p><p>If you did not receive a message with a code, please try again and ensure you select your own TeamSpeak name from the list</p></div>
        <div className="fld"><label htmlFor={codeId}>Enter confirmation code <em>*</em></label><div className={code ? 'inp' : 'inp ph'}><input id={codeId} data-feedback-secret className="f" placeholder="Paste the code from TeamSpeak" autoComplete="off" value={code} disabled={pending} onChange={event => change(event.target.value)} /></div></div>
    </section>;
    return <section className="pn frm">
        <div className="tx"><p>Join our TeamSpeak server at <a href={teamspeakUrl}>uk-sf.co.uk</a></p><p>When you press Request Code, we send a code to you in TeamSpeak</p><p className="warn">Select your own name from the list, or the code goes to someone else</p></div>
        <div className="acts end">
            <div className="fld grow"><label htmlFor={nameId}>TeamSpeak name</label>
                {pending ? <span role="status">Requesting code for {chosen?.label ?? selected}</span> :
                    <Select id={nameId} className={chosen ? 'inp' : 'inp ph'} label="TeamSpeak name" value={selected} onChange={setSelected} options={options}>
                        <span className="f">{chosen ? chosen.label : list.length ? 'Select your TeamSpeak name' : clients.isPending ? 'Loading TeamSpeak names' : 'TeamSpeak service not connected'}</span>
                        <i className="mi">expand_more</i>
                    </Select>}
            </div>
            <BusyButton busy={pending} type="button" className={canRequest ? 'btn' : 'btn off'} disabled={!canRequest} onClick={request}>Request Code</BusyButton>
        </div>
    </section>;
}
