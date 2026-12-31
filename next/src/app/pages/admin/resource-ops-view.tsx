import { useApiQuery } from '../../query';
import { QueryView } from '../../states';
import { dash, percent, runLabel, type ResourceRun } from './resource-model';

export type RunSummary = { runId: string; runEnd: string | null; samples: number; peakPlayers: number | null; avgHostCpuPercent: number | null; busyHostCpuSeconds?: number | null; redAlerts?: number | null; amberAlerts?: number | null; partial: boolean; pending: boolean; mission?: string | null };

const compared = 5;
const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
const heads: [string, string][] = [['Length', '13%'], ['Peak players', '13%'], ['Average load', '13%'], ['Above 90%', '12%'], ['Alerts', '18%'], ['', '10%']];

const busyMinutes = (summary: RunSummary) => typeof summary.busyHostCpuSeconds === 'number' ? Math.round(summary.busyHostCpuSeconds / 60) : null;
const minutesText = (minutes: number | null) => minutes === null ? dash : `${minutes} min`;

function length(run: ResourceRun | undefined, end: string | null): string {
    if (!run || !end) return dash;
    const minutes = Math.round((Date.parse(end) - Date.parse(run.start)) / 60000);
    return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min` : `${minutes} min`;
}

const average = (values: number[]) => values.length ? Math.round(values.reduce((total, value) => total + value, 0) / values.length) : null;

function comparison(summaries: RunSummary[]): [string, string, string, boolean][] {
    const settled = summaries.filter(summary => !summary.pending);
    const [latest, ...earlier] = settled;
    if (!latest) return [];
    const before = earlier.slice(0, compared);
    const players = average(before.flatMap(summary => summary.peakPlayers ?? []));
    const load = average(before.flatMap(summary => summary.avgHostCpuPercent ?? []));
    const gap = latest.avgHostCpuPercent !== null && load !== null ? latest.avgHostCpuPercent - load : null;
    const busy = busyMinutes(latest);
    const busyBefore = average(before.flatMap(summary => busyMinutes(summary) ?? []));
    const none = before.length ? 'No earlier figure to compare' : 'No earlier runs';
    const last = before.length === 1 ? 'last run' : `last ${before.length} runs`;
    return [
        ['Peak players', latest.peakPlayers === null ? dash : String(latest.peakPlayers), players === null ? none : `L${last.slice(1)}: ${players} on average`, false],
        ['Host load, average', percent(latest.avgHostCpuPercent), gap === null ? none : `${Math.abs(gap)} ${Math.abs(gap) === 1 ? 'point' : 'points'} ${gap >= 0 ? 'above' : 'below'} the ${last}`, (gap ?? 0) > 0],
        ['Time above 90% load', minutesText(busy), busyBefore === null ? none : `${busyBefore} min on average before`, busy !== null && busyBefore !== null && busy > busyBefore]
    ];
}

function Alerts({ red, amber }: { red?: number | null; amber?: number | null }) {
    if (typeof red !== 'number' || typeof amber !== 'number') return <>{dash}</>;
    return <><span className={`pl ${red ? 'red' : 'grey'}`}>{`${red} red`}</span> <span className={`pl ${amber ? 'amber' : 'grey'}`}>{`${amber} amber`}</span></>;
}

export function OpsView({ runs, onOpen }: { runs: ResourceRun[]; onOpen: (id: string) => void }) {
    const query = useApiQuery<RunSummary[]>('/resources/runs/summary');
    return <div className="pn ops" data-testid="op-summary"><div className="ah" style={{ padding: 0 }}><b>Op summary</b><span className="mu sm">Each op beside the previous ones, from the recorded runs</span></div>
        <QueryView query={query} failed="The op summary did not load" shape="list">{summaries => summaries.length ? <>
            <div className="cmp4">{comparison(summaries).map(([label, value, note, up]) => <div key={label}>{label}<b>{value}</b><span className={up ? 'up' : undefined}>{note}</span></div>)}</div>
            <div className="pn tp" style={{ background: 'transparent' }}><table className="tb"><thead><tr><th className="s" style={{ width: '21%' }}>Op<i className="mi">arrow_downward</i></th>{heads.map(([name, width]) => <th style={{ width }} key={name}>{name}</th>)}</tr></thead><tbody>
                {summaries.map(summary => {
                    const run = runs.find(item => item.id === summary.runId);
                    const name = summary.mission || (run ? run.kind === 'op' ? run.label || 'Op' : runLabel(run.runKey) : 'Recorded run');
                    return <tr key={summary.runId} data-testid="op-summary-row"><td className="b">{run ? day.format(new Date(run.start)) : dash}<small>{name}</small></td>
                        {summary.pending ? <td colSpan={5} className="mu">Summary pending…</td> : <>
                            <td>{length(run, summary.runEnd)}{summary.partial ? <small>Partial</small> : null}</td>
                            <td>{summary.peakPlayers ?? dash}</td>
                            <td>{percent(summary.avgHostCpuPercent)}</td>
                            <td>{minutesText(busyMinutes(summary))}</td>
                            <td><Alerts red={summary.redAlerts} amber={summary.amberAlerts} /></td>
                        </>}
                        <td>{run ? <button type="button" className="lk" onClick={() => onOpen(run.id)}><i className="mi">arrow_forward</i>Open</button> : null}</td></tr>;
                })}
            </tbody></table></div>
        </> : <div className="mu">No runs have been recorded yet</div>}</QueryView>
    </div>;
}
