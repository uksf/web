import { RetryButton } from '../../../ui/retry-button';
import { Link } from 'react-router-dom';
import type { ActionCounts, FundingMonth } from './home-actions';
import { formatDay, formatTime, formatWeekday, listedThisWeek, sameDay, weekDays, type RunningServers, type ScheduledOp, type ServerMission } from './home-schedule';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function ActionRow({ icon, text, to }: { icon: string; text: string; to: string }) {
    return <Link className="nd" to={to}>
        <span className="tdi" aria-hidden="true">{icon}</span>
        <b>{text}</b>
        <span className="tdi ch" aria-hidden="true">chevron_right</span>
    </Link>;
}

function ActionsUnavailable({ retry }: { retry: () => unknown }) {
    return <div className="td">
        <span className="tdi" aria-hidden="true">error_outline</span>
        <span className="tdt"><b>Some actions could not be checked</b></span>
        <RetryButton className="btn q sm" onRetry={retry}>Retry</RetryButton>
    </div>;
}

const allClear = <div className="td ok"><span className="tdi" aria-hidden="true">task_alt</span><span className="tdt"><b>No action needed</b></span></div>;

export function ActionNeeded({ counts }: { counts: ActionCounts }) {
    if (counts.loading) return <section className="pn tdc" data-testid="action-needed"><h2>Action needed</h2><div className="td"><span className="skl" /></div></section>;
    const rows = [
        counts.requests ? { icon: 'how_to_reg', text: `Review ${plural(counts.requests, 'command request')}`, to: '/command/requests' } : null,
        counts.applications ? { icon: 'person_add', text: `Review ${plural(counts.applications, 'application')}`, to: '/recruitment' } : null
    ].filter(row => row !== null);
    return <section className="pn tdc" data-testid="action-needed">
        <h2>Action needed{rows.length ? <span className="n">{rows.length}</span> : null}</h2>
        {rows.map(row => <ActionRow key={row.to} {...row} />)}
        {counts.failed ? <ActionsUnavailable retry={counts.retry} /> : rows.length ? null : allClear}
    </section>;
}

type PhoneWeekRowProps = { kind: string; day: Date; now: Date; title: string; chip: string; time: string; note?: string | null };

function PhoneWeekRow({ kind, day, now, title, chip, time, note = null }: PhoneWeekRowProps) {
    return <div className={`wk k-${kind}${sameDay(day, now) ? ' today' : ''}`}>
        <div className="dd"><b>{day.getUTCDate()}</b><span>{formatWeekday(day)}</span></div>
        <div className="ev"><b>{title}</b><span><em className="ch">{chip}</em>{note}</span></div>
        <div className="tm">{time}</div>
    </div>;
}

type DayOps = { day: Date; ops: ScheduledOp[] };

const dayLabel = (day: Date) => `${formatWeekday(day)} ${day.getUTCDate()}`;
const isTraining = (day: Date) => day.getUTCDay() === 3;

function TimelineRow({ day, now, kind = '', children }: { day: Date; now: Date; kind?: string; children: React.ReactNode }) {
    return <div className={`tl${kind}${sameDay(day, now) ? ' today' : ''}`}>
        <span className="d">{dayLabel(day)}</span>
        <i className="pt" />
        <span className="n">{children}</span>
    </div>;
}

function TimelineDay({ day, ops, now }: DayOps & { now: Date }) {
    return <>
        {isTraining(day) ? <TimelineRow day={day} now={now} kind=" app-training"><b>Training</b><small>Training · 19:30–22:00 UK</small></TimelineRow> : null}
        {ops.map(op => <TimelineRow key={op.warnoPath} day={day} now={now}><b>{op.title}</b><small>Main op · {formatTime(op.start)}</small></TimelineRow>)}
        {!isTraining(day) && !ops.length ? <TimelineRow day={day} now={now} kind=" empty">Nothing on</TimelineRow> : null}
    </>;
}

function PhoneDay({ day, ops, now }: DayOps & { now: Date }) {
    return <>
        {isTraining(day) ? <PhoneWeekRow kind="training" day={day} now={now} title="Training" chip="Training" time="19:30–22:00 UK" /> : null}
        {ops.map(op => <PhoneWeekRow key={op.warnoPath} kind="main" day={day} now={now} title={op.title} chip="Main op" time={formatTime(op.start)}
            note={op.hasWarno ? 'WARNO issued' : null} />)}
    </>;
}

export function Week({ ops, now, phone, running, servers = [] }: { ops: ScheduledOp[]; now: Date; phone: boolean; running: RunningServers; servers?: readonly ServerMission[] }) {
    const shown = ops.filter(op => listedThisWeek(op, now, running, servers));
    const days = weekDays(now).map(day => ({ day, ops: shown.filter(op => sameDay(op.start, day)) }));
    if (phone) {
        return <section className="pn" data-testid="week"><h2>The week ahead</h2>
            {days.map(entry => <PhoneDay key={formatDay(entry.day)} {...entry} now={now} />)}
        </section>;
    }
    return <section className="pn" data-testid="week"><h2>The week ahead</h2><div className="tls">
        {days.map(entry => <TimelineDay key={formatDay(entry.day)} {...entry} now={now} />)}
    </div></section>;
}

const pounds = (pence: number) => `£${Number.isInteger(pence / 100) ? pence / 100 : (pence / 100).toFixed(2)}`;
const payPal = [
    'M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86',
    'm6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686',
    'M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z'
].join('');

function Donate({ url }: { url: string }) {
    return <a className="btn q sm" href={url} target="_blank" rel="noreferrer">
        <svg className="pp" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={payPal} /></svg>Donate
    </a>;
}

export function Funding({ month }: { month: FundingMonth }) {
    const met = month.percentage >= 100;
    const filled = Math.min(100, month.percentage);
    const note = met ? `${month.payerCount} of you covered ${month.monthName}. Thanks!` : `Covered by members · ${plural(month.daysLeft, 'day')} left`;
    return <section className={met ? 'pn fd ok' : 'pn fd'} data-testid="funding"><h2>Server funding</h2>
        <div className="fv"><b>{pounds(month.raisedPence)}</b><span>of {pounds(month.targetPence)} this month</span><i>{month.percentage}%</i></div>
        <div className="fb" role="progressbar" aria-label="Server funding this month" aria-valuemin={0} aria-valuemax={100} aria-valuenow={filled}>
            <s style={{ width: `${filled}%` }} />
        </div>
        <div className="fm"><small>{note}</small>{month.donateUrl ? <Donate url={month.donateUrl} /> : null}</div>
    </section>;
}
