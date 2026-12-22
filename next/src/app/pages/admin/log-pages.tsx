import { useState } from 'react';
import { AdminPage, useLayout } from './admin-layout';
import { longDate, shortDate } from './format';
import { columns, CopyEntry, FilterField, Header, LogBody, Pager, Toolbar, tone, useLogs } from './log-table';

type BasicLog = { id: string; timestamp: string; message: string; level: number };
type AuditLog = BasicLog & { who: string };
type ErrorLog = BasicLog & { exception: string; statusCode: number; method: string; url: string; endpointName: string; userId: string; name: string };
type DiscordLog = BasicLog & { discordUserEventType: number; instigatorId: string; instigatorName: string; channelName: string; name: string };

const levelNames = ['DEBUG', 'INFO', 'ERROR', 'WARNING'];
const levelColour: Record<string, string> = { DEBUG: '#9e9e9e', INFO: '#8aa4c0', WARNING: '#e0b43c', ERROR: '#e57373' };
const statusColour = (status: number) => status >= 500 ? '#e57373' : '#e0b43c';

function useOpen() {
    const [open, setOpen] = useState<string>();
    return { open, toggle: (id: string) => setOpen(open === id ? undefined : id) };
}

function PhoneAudit() {
    const logs = useLogs<AuditLog>('/logging/audit');
    const { open, toggle } = useOpen();
    return <><FilterField value={logs.typed} onChange={logs.setTyped} /><LogBody logs={logs}>{rows => <div className="pn lt">{rows.map(row => <button type="button" className={row.id === open ? 'qr op' : 'qr'} aria-expanded={row.id === open} key={row.id} onClick={() => toggle(row.id)}><span className="w"><b>{row.who}</b><span className="mono">{shortDate(row.timestamp)}</span></span><p>{row.message}</p></button>)}</div>}</LogBody><Pager logs={logs} phone /></>;
}

function AuditList() {
    const layout = useLayout();
    const logs = useLogs<AuditLog>('/logging/audit');
    const { open, toggle } = useOpen();
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 140px minmax(0,1fr)' : '184px 170px minmax(0,1fr)';
    return <><Toolbar logs={logs} /><div className="pn lt lg32 list-rows"><Header template={template} names={['Time', 'Who', 'Message']} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const isOpen = row.id === open;
        const time = tablet ? shortDate(row.timestamp) : longDate(row.timestamp);
        const line = <button type="button" className={['lrow s32', tablet ? 'lr t8' : 'lr', isOpen ? 'op' : ''].filter(Boolean).join(' ')} style={columns(template)} aria-expanded={isOpen} key={row.id} onClick={() => toggle(row.id)}><span><span className="mono">{time}</span></span><span>{row.who}</span><span className={isOpen ? 'wr' : tablet ? 't8m' : undefined}>{row.message}</span></button>;
        return isOpen ? [line, <CopyEntry key={`${row.id}-copy`} text={`${longDate(row.timestamp)}\t${row.who}\t${row.message}`} />] : line;
    })}</LogBody><Pager logs={logs} /></div></>;
}

export function AuditPage() {
    const layout = useLayout();
    return <AdminPage tab="Audit">{layout === 'phone' ? <PhoneAudit /> : <AuditList />}</AdminPage>;
}

function errorDetail(row: ErrorLog): [string, string][] {
    return ([['URL', row.url], ['Endpoint', row.endpointName], ['User ID', row.userId], ['Name', row.name], ['Exception', row.exception]] as [string, string][]).filter(([, value]) => value);
}

export function ErrorsPage() {
    const layout = useLayout();
    const logs = useLogs<ErrorLog>('/logging/error');
    const { open, toggle } = useOpen();
    const tablet = layout !== 'desk';
    const template = tablet ? '112px 56px 132px minmax(0,1fr)' : '184px 64px 64px 210px 150px minmax(0,1fr)';
    const names = tablet ? ['Time', 'Status', 'User', 'Message'] : ['Time', 'Status', 'Method', 'Endpoint', 'User', 'Message'];
    return <AdminPage tab="Errors"><Toolbar logs={logs} /><div className="pn lt lg32 list-rows"><Header template={template} names={names} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const isOpen = row.id === open;
        const status = <span><span className="mlv" style={tone(statusColour(row.statusCode))}>{row.statusCode}</span></span>;
        const user = row.name || '—';
        const line = tablet
            ? <button type="button" className={isOpen ? 'lrow s32 lr t8 op' : 'lrow s32 lr t8'} style={columns(template)} aria-expanded={isOpen} key={row.id} onClick={() => toggle(row.id)}><span><span className="mono">{shortDate(row.timestamp)}</span></span>{status}<span>{user}</span><span className={isOpen ? 'wr' : 't8m'}>{row.message}</span></button>
            : <button type="button" className={isOpen ? 'lrow s32 lr op' : 'lrow s32 lr'} style={columns(template)} aria-expanded={isOpen} key={row.id} onClick={() => toggle(row.id)}><span><span className="mono">{longDate(row.timestamp)}</span></span>{status}<span><span className="mono">{row.method}</span></span><span>{row.endpointName || '—'}</span><span>{user}</span><span className={isOpen ? 'wr' : undefined}>{row.message}</span></button>;
        const detail = errorDetail(row);
        return isOpen ? [line, <CopyEntry key={`${row.id}-copy`} text={[`${longDate(row.timestamp)} ${row.statusCode} ${row.method}`, row.message, ...detail.map(([key, value]) => `${key}: ${value}`)].join('\n')}><dl className="kv">{detail.map(([key, value]) => [<dt key={`t${key}`}>{key}</dt>, <dd key={`d${key}`}>{value}</dd>])}</dl></CopyEntry>] : line;
    })}</LogBody><Pager logs={logs} /></div></AdminPage>;
}

const levelChips = ['DEBUG', 'INFO', 'WARNING', 'ERROR'].map((level): [string, string, string] => [level, level[0] + level.slice(1).toLowerCase(), levelColour[level]]);

export function LogsPage() {
    const layout = useLayout();
    const logs = useLogs<BasicLog>('/logging/basic', { url: 'levels', api: 'levels', all: 4 });
    const { open, toggle } = useOpen();
    const tablet = layout !== 'desk';
    const template = tablet ? '112px 64px minmax(0,1fr)' : '184px 90px minmax(0,1fr)';
    return <AdminPage tab="Logs"><Toolbar logs={logs} chips={levelChips} /><div className="pn lt lg32 list-rows"><Header template={template} names={['Time', 'Level', 'Message']} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const level = levelNames[row.level] ?? 'INFO';
        const isOpen = row.id === open;
        const time = <span><span className="mono">{tablet ? shortDate(row.timestamp) : longDate(row.timestamp)}</span></span>;
        const chip = <span><span className="mlv" style={tone(levelColour[level])}>{level}</span></span>;
        const message = <span className={isOpen ? 'wr' : tablet ? 't8m' : undefined} title={row.message}>{row.message}</span>;
        return tablet
            ? <button type="button" className={isOpen ? 'lrow s32 lr t8 op' : 'lrow s32 lr t8'} style={columns(template)} aria-expanded={isOpen} key={row.id} onClick={() => toggle(row.id)}>{time}{chip}{message}</button>
            : <div className="lrow s32 lr" style={columns(template)} key={row.id}>{time}{chip}{message}</div>;
    })}</LogBody>{logs.result.data?.data.length ? <Pager logs={logs} /> : null}</div></AdminPage>;
}

const discordEvents: [api: string, label: string, colour: string][] = [['Joined', 'JOINED', '#8fc79a'], ['Left', 'LEFT', '#9e9e9e'], ['Banned', 'BANNED', '#e57373'], ['Unbanned', 'UNBANNED', '#8aa4c0'], ['Message_Deleted', 'MESSAGE DELETED', '#e0b43c']];
const discordChips = discordEvents.map(([api, label, colour]): [string, string, string] => [api, label[0] + label.slice(1).toLowerCase(), colour]);

export function DiscordPage() {
    const layout = useLayout();
    const logs = useLogs<DiscordLog>('/logging/discord', { url: 'events', api: 'eventTypes', all: 5 });
    const { open, toggle } = useOpen();
    const tablet = layout !== 'desk';
    const template = tablet ? '112px 92px 104px minmax(0,1fr)' : '184px 130px 130px 180px minmax(0,1fr)';
    const names = tablet ? ['Time', 'Event', 'Instigator', 'Message'] : ['Time', 'Event', 'Instigator', 'Instigator ID', 'Message'];
    return <AdminPage tab="Discord"><Toolbar logs={logs} chips={discordChips} /><div className="pn lt lg32 list-rows"><Header template={template} names={names} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const [, event, colour] = discordEvents[row.discordUserEventType] ?? discordEvents[0];
        const label = <span><span className="mlv" style={tone(colour)}>{event}</span></span>;
        const isOpen = row.id === open;
        const message = <span className={isOpen ? 'wr' : tablet ? 't8m' : undefined} title={row.message}>{row.message}</span>;
        return tablet
            ? <button type="button" className={isOpen ? 'lrow s32 lr t8 op' : 'lrow s32 lr t8'} style={columns(template)} aria-expanded={isOpen} key={row.id} onClick={() => toggle(row.id)}><span><span className="mono">{shortDate(row.timestamp)}</span></span>{label}<span>{row.instigatorName}</span>{message}</button>
            : <div className="lrow s32 lr" style={columns(template)} key={row.id}><span><span className="mono">{longDate(row.timestamp)}</span></span>{label}<span>{row.instigatorName}</span><span><span className="mono">{row.instigatorId}</span></span>{message}</div>;
    })}</LogBody>{logs.result.data?.data.length ? <Pager logs={logs} /> : null}</div></AdminPage>;
}
