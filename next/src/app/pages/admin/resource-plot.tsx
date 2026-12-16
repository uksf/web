import { type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import type { ChartData } from './resource-model';

const palette = ['#4f86c6', '#e8a070', '#6cbf84', '#c78fd6', '#5fc4c4', '#e0c27a', '#d07070', '#9aa7b8'];
const axis = '#8a8272';
const left = 34;
const right = 6;
const top = 8;
const zone = 'Europe/London';
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const clockSeconds = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const bandFill = { red: 'rgba(208,68,68,.18)', amber: 'rgba(232,181,64,.14)' };

export const momentTime = (at: number) => clockSeconds.format(new Date(at));

function niceMax(chart: ChartData): number {
    if (chart.max !== null) return chart.max;
    const peak = Math.max(0, ...chart.lines.flatMap(line => line.values.filter((value): value is number => value !== null)));
    if (peak <= 0) return 1;
    const step = 10 ** Math.floor(Math.log10(peak));
    return Math.ceil(peak / step * 1.1) * step;
}

const label = (value: number, unit: string) => `${Number(value.toFixed(value < 10 && value % 1 ? 1 : 0))}${unit}`;
const reading = (value: number | null, unit: string) => value === null ? '–' : `${Number(value.toFixed(2))}${unit}`;

export type PlotProps = { chart: ChartData; times: number[]; width: number; height: number; point?: number; marks?: number[]; onPoint?: (index: number | undefined) => void; onPick?: (index: number) => void };

export function Plot({ chart, times, width, height, point, marks = [], onPoint, onPick }: PlotProps) {
    const bottom = height - 20;
    const first = times[0] ?? 0;
    const span = Math.max(1, (times[times.length - 1] ?? 1) - first);
    const x = (at: number) => left + (at - first) / span * (width - left - right);
    const max = niceMax(chart);
    const y = (value: number) => bottom - Math.min(1, value / max) * (bottom - top);
    const grid = [1, 0.75, 0.5, 0.25, 0].map(part => [y(max * part), label(max * part, chart.unit)] as const);
    const ticks = times.length > 1 ? [0, 1 / 3, 2 / 3, 1].map(part => first + span * part) : [];
    const indexAt = (event: MouseEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const at = first + ((event.clientX - box.left) / box.width * width - left) / (width - left - right) * span;
        let best = 0;
        times.forEach((time, index) => { if (Math.abs(time - at) < Math.abs(times[best] - at)) best = index; });
        return best;
    };
    const key = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!times.length) return;
        const current = point ?? times.length - 1;
        if (event.key === 'ArrowLeft') onPoint?.(Math.max(0, current - 1));
        if (event.key === 'ArrowRight') onPoint?.(Math.min(times.length - 1, current + 1));
        if (event.key === 'Enter' && onPick) onPick(current);
    };
    const pct = point === undefined ? 0 : x(times[point]) / width * 100;
    const place: CSSProperties = pct > 50 ? { right: `${(100 - pct + 1.2).toFixed(2)}%` } : { left: `${(pct + 1.2).toFixed(2)}%` };
    const segments = (values: (number | null)[]) => values.reduce<string[][]>((runs, value, index) => {
        if (value === null) { if (runs[runs.length - 1]?.length) runs.push([]); return runs; }
        runs[runs.length - 1].push(`${x(times[index]).toFixed(1)},${y(value).toFixed(1)}`);
        return runs;
    }, [[]]).filter(run => run.length);
    const interactive = !!(onPoint || onPick);
    return <div className="rc">
        <div className="rch"><b>{chart.title}</b>{chart.note ? <span className="rcn">{chart.note}</span> : null}
            {chart.info ? <span className="rci" title={chart.info}><i className="mi">info</i></span> : null}
            <span className="rck">{chart.lines.length > 1 ? chart.lines.map((line, index) => <span key={line.id ?? line.label}><i style={{ background: palette[index % palette.length] }} />{line.label}</span>) : null}</span></div>
        <div className="rc2" role={interactive ? 'slider' : undefined} tabIndex={interactive ? 0 : undefined} aria-label={interactive ? `${chart.title} moment` : undefined} aria-valuemin={interactive ? 0 : undefined} aria-valuemax={interactive ? Math.max(0, times.length - 1) : undefined} aria-valuenow={interactive ? point ?? times.length - 1 : undefined} aria-valuetext={interactive && point !== undefined ? momentTime(times[point]) : undefined}
            onMouseMove={onPoint ? event => onPoint(indexAt(event)) : undefined} onMouseLeave={onPoint ? () => onPoint(undefined) : undefined} onClick={onPick ? event => onPick(indexAt(event)) : undefined} onKeyDown={interactive ? key : undefined}>
            <svg viewBox={`0 0 ${width} ${height}`} height={height} preserveAspectRatio="none">
                {(chart.bands ?? []).map(band => <rect key={`${band.from}-${band.level}`} x={x(Math.max(first, band.from))} y={top} width={Math.max(2, x(Math.min(first + span, band.to)) - x(Math.max(first, band.from)))} height={bottom - top} fill={bandFill[band.level]} />)}
                {grid.map(([at, text]) => [<line key={`l${text}`} x1={left} x2={width - right} y1={at} y2={at} stroke="rgba(255,240,210,.07)" />, <text key={`t${text}`} x="28" y={(at + 4).toFixed(1)} textAnchor="end" fontSize="10" fill={axis}>{text}</text>])}
                {ticks.map((at, index) => <text key={at} x={x(at)} y={height - 5} textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'} fontSize="10" fill={axis}>{clock.format(new Date(at))}</text>)}
                {marks.filter(at => at >= first && at <= first + span).map(at => <line key={at} x1={x(at)} x2={x(at)} y1={top} y2={bottom} stroke="#e0c27a" strokeDasharray="3 3" strokeWidth="1" opacity=".8" />)}
                {chart.lines.map((line, index) => segments(line.values).map((run, at) => <polyline key={`${line.id ?? line.label}-${at}`} points={run.join(' ')} fill="none" stroke={palette[index % palette.length]} strokeWidth="1.6" strokeLinejoin="round" />))}
            </svg>
            {point !== undefined && times[point] !== undefined ? <>
                <span className="hl" style={{ left: `${pct.toFixed(2)}%`, height: `${bottom - top}px` }} />
                {chart.lines.map((line, index) => line.values[point] === null ? null : <span className="hd" key={line.id ?? line.label} style={{ left: `${pct.toFixed(2)}%`, top: `${y(line.values[point] ?? 0).toFixed(1)}px`, background: palette[index % palette.length] }} />)}
                <div className="tt" style={place}><span className="tm">{momentTime(times[point])}</span>{chart.lines.map((line, index) => <span key={line.id ?? line.label}><i style={{ background: palette[index % palette.length] }} />{`${line.label} ${reading(line.values[point], chart.unit)}`}</span>)}</div>
            </> : null}
        </div>
    </div>;
}

export function Spark({ values, color }: { values: (number | null)[]; color: string }) {
    const numbers = values.map(value => value ?? 0);
    const peak = Math.max(1, ...numbers);
    const points = numbers.map((value, index) => `${(index * 200 / Math.max(1, numbers.length - 1)).toFixed(1)},${(32 - value / peak * 28).toFixed(1)}`).join(' ');
    return <svg viewBox="0 0 200 34" height="34" preserveAspectRatio="none" style={{ display: 'block', width: '100%' }}><polygon points={`0,34 ${points} 200,34`} fill={color} opacity=".14" /><polyline points={points} fill="none" stroke={color} strokeWidth="1.5" /></svg>;
}
