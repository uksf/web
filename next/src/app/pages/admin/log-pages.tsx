import { useState, type ReactNode } from 'react';
import { Glide } from '../../../ui/expand';
import { AdminPage, useLayout } from './admin-layout';
import { fullStamp, shortDate } from './format';
import { Chips, columns, CopyEntry, FilterField, Header, LogBody, LogPager, Toolbar, tone, useLogs, type LogQuery } from './log-table';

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

type Card = { title: ReactNode; lead?: ReactNode; detail: (open: boolean) => ReactNode };

function PhoneLog<T extends BasicLog>({ logs, chips, card }: { logs: LogQuery<T>; chips?: [string, string, string][]; card: (row: T) => Card }) {
    const { open, toggle } = useOpen();
    return <><FilterField value={logs.typed} onChange={logs.setTyped} />{chips ? <div className="atb"><Chips items={chips} selected={logs.chips} onToggle={logs.toggleChip} /></div> : null}<LogBody logs={logs}>{rows => <div className="pn lt">{rows.map(row => {
        const isOpen = row.id === open;
        const { title, lead, detail } = card(row);
        return <Glide open={isOpen} className="lgx" key={row.id}><button type="button" className={isOpen ? 'qr op' : 'qr'} aria-expanded={isOpen} onClick={() => toggle(row.id)}><span className="w"><b>{title}</b><span className="mono">{shortDate(row.timestamp)}</span></span><p>{lead}<span data-feedback-secret>{row.message}</span></p></button>{detail(isOpen)}</Glide>;
    })}</div>}</LogBody><LogPager logs={logs} phone /></>;
}

const auditText = (row: AuditLog) => `${fullStamp(row.timestamp)}\t${row.who}\t${row.message}`;

function PhoneAudit() {
    return <PhoneLog logs={useLogs<AuditLog>('/logging/audit')} card={row => ({ title: row.who, detail: () => <CopyEntry text={auditText(row)} /> })} />;
}

function AuditList() {
    const layout = useLayout();
    const logs = useLogs<AuditLog>('/logging/audit');
    const { open, toggle } = useOpen();
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 140px minmax(0,1fr)' : '184px 170px minmax(0,1fr)';
    return <><Toolbar logs={logs} /><div className="pn lt list-rows"><Header template={template} names={['Time', 'Who', 'Message']} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const isOpen = row.id === open;
        const time = tablet ? shortDate(row.timestamp) : fullStamp(row.timestamp);
        const line = <button type="button" className={['lrow s32', tablet ? 'lr t8' : 'lr', isOpen ? 'op' : ''].filter(Boolean).join(' ')} style={columns(template)} aria-expanded={isOpen} onClick={() => toggle(row.id)}><span><span className="mono">{time}</span></span><span>{row.who}</span><span data-feedback-secret className={isOpen ? 'wr' : undefined}>{row.message}</span></button>;
        return <Glide open={isOpen} className="lgx" key={row.id}>{line}<CopyEntry text={auditText(row)} /></Glide>;
    })}</LogBody><LogPager logs={logs} /></div></>;
}

export function AuditPage() {
    const layout = useLayout();
    return <AdminPage tab="Audit">{layout === 'phone' ? <PhoneAudit /> : <AuditList />}</AdminPage>;
}

function errorDetail(row: ErrorLog): [string, string][] {
    return ([['URL', row.url], ['Endpoint', row.endpointName], ['User ID', row.userId], ['Name', row.name], ['Exception', row.exception]] as [string, string][]).filter(([, value]) => value);
}

function ErrorDetail({ row, open }: { row: ErrorLog; open: boolean }) {
    const detail = errorDetail(row);
    return <CopyEntry text={[`${fullStamp(row.timestamp)} ${row.statusCode} ${row.method}`, row.message, ...detail.map(([key, value]) => `${key}: ${value}`)].join('\n')}>{open ? <dl className="kv">{detail.map(([key, value]) => [<dt key={`t${key}`}>{key}</dt>, <dd data-feedback-secret key={`d${key}`}>{value}</dd>])}</dl> : null}</CopyEntry>;
}

const Status = ({ row }: { row: ErrorLog }) => <span className="mlv" style={tone(statusColour(row.statusCode))}>{row.statusCode}</span>;

export function ErrorsPage() {
    const layout = useLayout();
    const logs = useLogs<ErrorLog>('/logging/error');
    const { open, toggle } = useOpen();
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 56px 132px minmax(0,1fr)' : '184px 64px 64px 210px 150px minmax(0,1fr)';
    const names = tablet ? ['Time', 'Status', 'User', 'Message'] : ['Time', 'Status', 'Method', 'Endpoint', 'User', 'Message'];
    if (layout === 'phone') return <AdminPage tab="Errors"><PhoneLog logs={logs} card={row => ({ title: row.name || '—', lead: <><Status row={row} /> <span className="mono">{row.method}</span> </>, detail: open => <ErrorDetail row={row} open={open} /> })} /></AdminPage>;
    return <AdminPage tab="Errors"><Toolbar logs={logs} /><div className="pn lt list-rows"><Header template={template} names={names} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const isOpen = row.id === open;
        const status = <span><Status row={row} /></span>;
        const user = row.name || '—';
        const line = tablet
            ? <button type="button" className={isOpen ? 'lrow s32 lr t8 op' : 'lrow s32 lr t8'} style={columns(template)} aria-expanded={isOpen} onClick={() => toggle(row.id)}><span><span className="mono">{shortDate(row.timestamp)}</span></span>{status}<span>{user}</span><span data-feedback-secret className={isOpen ? 'wr' : undefined}>{row.message}</span></button>
            : <button type="button" className={isOpen ? 'lrow s32 lr op' : 'lrow s32 lr'} style={columns(template)} aria-expanded={isOpen} onClick={() => toggle(row.id)}><span><span className="mono">{fullStamp(row.timestamp)}</span></span>{status}<span><span className="mono">{row.method}</span></span><span>{row.endpointName || '—'}</span><span>{user}</span><span data-feedback-secret className={isOpen ? 'wr' : undefined}>{row.message}</span></button>;
        return <Glide open={isOpen} className="lgx" key={row.id}>{line}<ErrorDetail row={row} open={isOpen} /></Glide>;
    })}</LogBody><LogPager logs={logs} /></div></AdminPage>;
}

const levelChips = ['DEBUG', 'INFO', 'WARNING', 'ERROR'].map((level): [string, string, string] => [level, level[0] + level.slice(1).toLowerCase(), levelColour[level]]);

function Level({ row }: { row: BasicLog }) {
    const level = levelNames[row.level] ?? 'INFO';
    return <span className="mlv" style={tone(levelColour[level])}>{level}</span>;
}

const basicText = (row: BasicLog) => `${fullStamp(row.timestamp)}\t${levelNames[row.level] ?? 'INFO'}\t${row.message}`;

export function LogsPage() {
    const layout = useLayout();
    const logs = useLogs<BasicLog>('/logging/basic', { url: 'levels', api: 'levels', all: 4 });
    const { open, toggle } = useOpen();
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 64px minmax(0,1fr)' : '184px 90px minmax(0,1fr)';
    if (layout === 'phone') return <AdminPage tab="Logs"><PhoneLog logs={logs} chips={levelChips} card={row => ({ title: <Level row={row} />, detail: () => <CopyEntry text={basicText(row)} /> })} /></AdminPage>;
    return <AdminPage tab="Logs"><Toolbar logs={logs} chips={levelChips} /><div className="pn lt list-rows"><Header template={template} names={['Time', 'Level', 'Message']} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const isOpen = row.id === open;
        const time = <span><span className="mono">{tablet ? shortDate(row.timestamp) : fullStamp(row.timestamp)}</span></span>;
        const chip = <span><Level row={row} /></span>;
        const message = <span data-feedback-secret className={isOpen ? 'wr' : undefined}>{row.message}</span>;
        const line = <button type="button" className={['lrow s32 lr', tablet ? 't8' : '', isOpen ? 'op' : ''].filter(Boolean).join(' ')} style={columns(template)} aria-expanded={isOpen} onClick={() => toggle(row.id)}>{time}{chip}{message}</button>;
        return <Glide open={isOpen} className="lgx" key={row.id}>{line}<CopyEntry text={basicText(row)} /></Glide>;
    })}</LogBody>{logs.result.data?.data.length ? <LogPager logs={logs} /> : null}</div></AdminPage>;
}

const discordEvents: [api: string, label: string, colour: string][] = [['Joined', 'JOINED', '#8fc79a'], ['Left', 'LEFT', '#9e9e9e'], ['Banned', 'BANNED', '#e57373'], ['Unbanned', 'UNBANNED', '#8aa4c0'], ['Message_Deleted', 'MESSAGE DELETED', '#e0b43c']];
const discordChips = discordEvents.map(([api, label, colour]): [string, string, string] => [api, label[0] + label.slice(1).toLowerCase(), colour]);

function Event({ row }: { row: DiscordLog }) {
    const [, event, colour] = discordEvents[row.discordUserEventType] ?? discordEvents[0];
    return <span className="mlv" style={tone(colour)}>{event}</span>;
}

const discordText = (row: DiscordLog) => `${fullStamp(row.timestamp)}\t${row.instigatorName}\t${row.message}`;

export function DiscordPage() {
    const layout = useLayout();
    const logs = useLogs<DiscordLog>('/logging/discord', { url: 'events', api: 'eventTypes', all: 5 });
    const { open, toggle } = useOpen();
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 92px 104px minmax(0,1fr)' : '184px 130px 130px 180px minmax(0,1fr)';
    const names = tablet ? ['Time', 'Event', 'Instigator', 'Message'] : ['Time', 'Event', 'Instigator', 'Instigator ID', 'Message'];
    if (layout === 'phone') return <AdminPage tab="Discord"><PhoneLog logs={logs} chips={discordChips} card={row => ({ title: row.instigatorName, lead: <><Event row={row} /> </>, detail: () => <CopyEntry text={discordText(row)} /> })} /></AdminPage>;
    return <AdminPage tab="Discord"><Toolbar logs={logs} chips={discordChips} /><div className="pn lt list-rows"><Header template={template} names={names} tablet={tablet} /><LogBody logs={logs}>{rows => rows.map(row => {
        const label = <span><Event row={row} /></span>;
        const isOpen = row.id === open;
        const message = <span data-feedback-secret className={isOpen ? 'wr' : undefined}>{row.message}</span>;
        const time = <span><span className="mono">{tablet ? shortDate(row.timestamp) : fullStamp(row.timestamp)}</span></span>;
        const line = <button type="button" className={['lrow s32 lr', tablet ? 't8' : '', isOpen ? 'op' : ''].filter(Boolean).join(' ')} style={columns(template)} aria-expanded={isOpen} onClick={() => toggle(row.id)}>{time}{label}<span>{row.instigatorName}</span>{tablet ? null : <span><span className="mono">{row.instigatorId}</span></span>}{message}</button>;
        return <Glide open={isOpen} className="lgx" key={row.id}>{line}<CopyEntry text={discordText(row)} /></Glide>;
    })}</LogBody>{logs.result.data?.data.length ? <LogPager logs={logs} /> : null}</div></AdminPage>;
}
