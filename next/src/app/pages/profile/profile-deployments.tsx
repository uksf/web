import { EmptyState } from '../../../ui/empty';
import '../../../ui/empty.css';
import { useApiQuery } from '../../query';
import { PageFailed, PageLoading } from '../../states';
import { longDate } from './profile-data';
import './profile-deployments.css';

type AttendanceWeek = { week: string; nights: number };
type Deployment = {
    operations: number;
    fieldHours: number | null;
    lastDeployed: string | null;
    mostPlayedMap: string | null;
    attendance: AttendanceWeek[];
    inField: { accuracyPercent: number | null; onFootMetres: number; flownMetres: number | null; timesWounded: number; timesUnconscious: number; explosivesPlaced: number };
};
type Figure = { label: string; value: string | number | null };

function Figures({ values, small = false }: { values: Figure[]; small?: boolean }) {
    return <div className={small ? 'deployment-figures small' : 'deployment-figures'}>{values.filter(item => item.value != null).map(item => <div key={item.label}><b>{item.value}</b><span>{item.label}</span></div>)}</div>;
}

function Attendance({ weeks }: { weeks: AttendanceWeek[] }) {
    if (!weeks.length) return null;
    const counts = new Map(weeks.map(item => [item.week.slice(0, 10), item.nights]));
    const dates = [...counts.keys()].sort();
    const start = new Date(`${dates[0]}T00:00:00Z`);
    const end = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
    const items: { date: string; nights: number }[] = [];
    for (let day = start.getTime(); day <= end.getTime(); day += 7 * 86400000) {
        const date = new Date(day).toISOString().slice(0, 10);
        items.push({ date, nights: counts.get(date) ?? 0 });
    }
    const nights = (count: number) => `${count} ${count === 1 ? 'night' : 'nights'}`;
    const marks = items.map(item => {
        const text = `${item.date}: ${nights(item.nights)}`;
        return <span key={item.date} className={`n${Math.min(item.nights, 3)}`} title={text} aria-label={text} />;
    });
    const first = longDate(`${dates[0]}T12:00:00Z`);
    const last = dates.length > 1 ? longDate(`${dates[dates.length - 1]}T12:00:00Z`) : null;
    const legend = ['None', '1', '2', '3 or more nights a week'];
    return <>
        <div className="sbh">Attendance</div>
        <div className="deployment-weeks">{marks}</div>
        <div className="deployment-dates"><span>{first}</span>{last ? <span>{last}</span> : null}</div>
        <div className="deployment-legend">{legend.map((name, index) => <span key={name}><i className={`n${index}`} />{name}</span>)}</div>
    </>;
}

export function DeploymentsCard({ accountId, mine }: { accountId: string; mine: boolean }) {
    const query = useApiQuery<Deployment>(`/accounts/${encodeURIComponent(accountId)}/deployments`);
    const data = query.data;
    const field = data?.inField;
    return <section className="pn rs" aria-labelledby="deployments-title"><h2 id="deployments-title">Deployments</h2>
        {query.isError ? <PageFailed title="Deployments did not load" onRetry={() => query.refetch()} />
            : query.isPending ? <PageLoading shape="lines" label="Loading deployments" />
                : data && !data.operations ? <EmptyState kind="none" title="No deployments recorded" detail="No sessions have been recorded for this member" />
                    : data && field ? <>
                        <Figures values={[
                            { label: 'Operations', value: data.operations },
                            { label: 'Hours in the field', value: data.fieldHours },
                            { label: 'Last deployed', value: data.lastDeployed ? longDate(data.lastDeployed) : null },
                            { label: 'Most played', value: data.mostPlayedMap || null }
                        ]} />
                        <Attendance weeks={data.attendance ?? []} />
                        <div className="sbh">In the field <i className="mi lk" aria-hidden="true">lock</i><em>{mine ? 'Only you and command see this' : 'Only they and command see this'}</em></div>
                        <Figures small values={[
                            { label: 'Accuracy', value: field.accuracyPercent == null ? null : `${field.accuracyPercent}%` },
                            { label: 'On foot', value: `${Number((field.onFootMetres / 1000).toFixed(1))} km` },
                            { label: 'Flown', value: field.flownMetres == null ? null : `${Number((field.flownMetres / 1000).toFixed(1))} km` },
                            { label: 'Times wounded', value: field.timesWounded },
                            { label: 'Times unconscious', value: field.timesUnconscious },
                            { label: 'Explosives placed', value: field.explosivesPlaced }
                        ]} />
                    </> : null}
    </section>;
}
