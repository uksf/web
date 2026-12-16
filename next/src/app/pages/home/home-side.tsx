import { Link } from 'react-router-dom';
import type { ActionCounts, FundingMonth } from './home-actions';
import { formatDay, formatTime, formatWeekday, listedThisWeek, sameDay, weekDays, type ScheduledOp } from './home-schedule';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function ActionRow({ icon, text, to }: { icon: string; text: string; to: string }) {
    return <Link className="nd" to={to}>
        <span className="tdi" aria-hidden="true">{icon}</span>
        <b>{text}</b>
        <span className="tdi ch" aria-hidden="true">chevron_right</span>
    </Link>;
}

function ActionsUnavailable({ retry }: { retry: () => void }) {
    return <div className="td">
        <span className="tdi" aria-hidden="true">error_outline</span>
        <span className="tdt"><b>Some actions could not be checked</b></span>
        <button type="button" className="btn q sm" onClick={retry}>Retry</button>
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

export function Week({ ops, now, phone, runningServerId }: { ops: ScheduledOp[]; now: Date; phone: boolean; runningServerId?: string | readonly string[] | null }) {
    const shown = ops.filter(op => listedThisWeek(op, now, runningServerId));
    const days = weekDays(now).map(day => ({ day, ops: shown.filter(op => sameDay(op.start, day)) }));
    const label = (day: Date) => `${formatWeekday(day)} ${day.getUTCDate()}`;
    if (phone) {
        return <section className="pn" data-testid="week"><h2>The week ahead</h2>
            {days.flatMap(({ day, ops: dayOps }) => [
                ...(day.getUTCDay() === 3 ? [<PhoneWeekRow key="training" kind="training" day={day} now={now} title="Training" chip="Training" time="19:30–22:00 UK" />] : []),
                ...dayOps.map(op => <PhoneWeekRow key={op.warnoPath} kind="main" day={day} now={now} title={op.title} chip="Main op" time={formatTime(op.start)}
                    note={op.hasWarno ? 'WARNO issued' : null} />)
            ])}
        </section>;
    }
    return <section className="pn" data-testid="week"><h2>The week ahead</h2><div className="tls">
        {days.flatMap(({ day, ops: dayOps }) => {
            const training = day.getUTCDay() === 3;
            return [
                ...(training ? [<div key="training" className={`tl app-training${sameDay(day, now) ? ' today' : ''}`}><span className="d">{label(day)}</span><i className="pt" /><span className="n"><b>Training</b><small>Training · 19:30–22:00 UK</small></span></div>] : []),
                ...dayOps.map(op => <div key={op.warnoPath} className={`tl${sameDay(day, now) ? ' today' : ''}`}><span className="d">{label(day)}</span><i className="pt" /><span className="n"><b>{op.title}</b><small>Main op · {formatTime(op.start)}</small></span></div>),
                ...(!training && !dayOps.length ? [<div key={formatDay(day)} className={`tl empty${sameDay(day, now) ? ' today' : ''}`}><span className="d">{label(day)}</span><i className="pt" /><span className="n">Nothing on</span></div>] : [])
            ];
        })}
    </div></section>;
}

const pounds = (pence: number) => `£${Number.isInteger(pence / 100) ? pence / 100 : (pence / 100).toFixed(2)}`;
const payPal = 'M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z';

export function Funding({ month }: { month: FundingMonth }) {
    const met = month.percentage >= 100;
    const note = met ? `${month.payerCount} of you covered ${month.monthName}. Thanks!` : `Covered by members · ${plural(month.daysLeft, 'day')} left`;
    return <section className={met ? 'pn fd ok' : 'pn fd'} data-testid="funding"><h2>Server funding</h2>
        <div className="fv"><b>{pounds(month.raisedPence)}</b><span>of {pounds(month.targetPence)} this month</span><i>{month.percentage}%</i></div>
        <div className="fb" role="progressbar" aria-label="Server funding this month" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, month.percentage)}><s style={{ width: `${Math.min(100, month.percentage)}%` }} /></div>
        <div className="fm"><small>{note}</small>{month.donateUrl ? <a className="btn q sm" href={month.donateUrl} target="_blank" rel="noreferrer"><svg className="pp" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={payPal} /></svg>Donate</a> : null}</div>
    </section>;
}
