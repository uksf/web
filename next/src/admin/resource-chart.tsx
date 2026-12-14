import { type CSSProperties, type MouseEvent } from 'react';

export type ChartSpec = {
    title: string; info?: string; keys: string[][]; w: number; h: number;
    bands: string[][]; grid: string[][]; x: string[][]; marks: string[]; cursor?: string; series: number[][];
};

const palette = ['#4f86c6', '#e8a070', '#6cbf84'];
const axis = '#8a8272';
const left = 34;
const right = 6;

const at = (chart: ChartSpec, index: number, count: number) => left + index * (chart.w - left - right) / (count - 1);
const floor = (chart: ChartSpec) => Number(chart.grid[chart.grid.length - 1][0]);

function reading(chart: ChartSpec, y: number) {
    const top = chart.grid[0][1];
    const value = (floor(chart) - y) / (floor(chart) - 8) * parseFloat(top);
    if (top.endsWith('%')) return `${Math.round(value)}%`;
    return chart.title.includes('(') ? String(Number(value.toFixed(1))) : String(Math.round(value));
}

export type Moment = { index: number; time: string; readings?: string[] };

function Overlay({ chart, moment }: { chart: ChartSpec; moment: Moment }) {
    const pct = at(chart, moment.index, chart.series[0].length) / chart.w * 100;
    const place = pct > 50 ? { right: `${(100 - pct + 1.2).toFixed(2)}%` } : { left: `${(pct + 1.2).toFixed(2)}%` };
    const names = chart.keys.length ? chart.keys.map(([name]) => name) : [chart.title];
    return <>
        <span className="hl" style={{ left: `${pct.toFixed(2)}%`, height: `${floor(chart) - 8}px` }} />
        {chart.series.map((ys, index) => <span className="hd" key={index} style={{ left: `${pct.toFixed(2)}%`, top: `${ys[moment.index].toFixed(1)}px`, background: palette[index] }} />)}
        <div className="tt" style={place}><span className="tm">{moment.time}</span>{chart.series.map((ys, index) => <span key={index}><i style={{ background: palette[index] }} />{`${names[index]} ${moment.readings?.[index] ?? reading(chart, ys[moment.index])}`}</span>)}</div>
    </>;
}

export function Chart({ chart, moment, onPoint }: { chart: ChartSpec; moment?: Moment; onPoint?: (index: number | undefined) => void }) {
    const bottom = floor(chart);
    const count = chart.series[0].length;
    const point = (event: MouseEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width * chart.w;
        onPoint?.(Math.max(0, Math.min(count - 1, Math.round((x - left) / (chart.w - left - right) * (count - 1)))));
    };
    return <div className="rc">
        <div className="rch"><b>{chart.title}</b>{chart.info ? <span className="rci" title={chart.info}><i className="mi">info</i></span> : null}<span className="rck">{chart.keys.map(([name, color]) => <span key={name}><i style={{ background: color }} />{name}</span>)}</span></div>
        <div className="rc2" onMouseMove={onPoint ? point : undefined} onMouseLeave={onPoint ? () => onPoint(undefined) : undefined}>
            <svg viewBox={`0 0 ${chart.w} ${chart.h}`} height={chart.h} preserveAspectRatio="none">
                {chart.bands.map(([x, width, fill]) => <rect key={x} x={x} y="8" width={width} height={bottom - 8} fill={fill} />)}
                {chart.grid.map(([y, label]) => [<line key={`l${y}`} x1={left} x2={chart.w - right} y1={y} y2={y} stroke="rgba(255,240,210,.07)" />, <text key={`t${y}`} x="28" y={(Number(y) + 4).toFixed(1)} textAnchor="end" fontSize="10" fill={axis}>{label}</text>])}
                {chart.x.map(([x, label, anchor]) => <text key={label} x={x} y={chart.h - 5} textAnchor={anchor as 'start' | 'middle' | 'end'} fontSize="10" fill={axis}>{label}</text>)}
                {chart.marks.map(x => <line key={x} x1={x} x2={x} y1="8" y2={bottom} stroke="#e0c27a" strokeDasharray="3 3" strokeWidth="1" opacity=".8" />)}
                {chart.series.map((ys, index) => <polyline key={index} points={ys.map((y, i) => `${at(chart, i, count).toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke={palette[index]} strokeWidth="1.6" strokeLinejoin="round" />)}
                {chart.cursor ? <line x1={chart.cursor} x2={chart.cursor} y1="8" y2={bottom} stroke="#f5f0e6" strokeWidth="1" /> : null}
            </svg>
            {moment ? <Overlay chart={chart} moment={moment} /> : null}
        </div>
    </div>;
}

const sparkStyle = { display: 'block', width: '100%' } as CSSProperties;

export function Spark({ ys, color }: { ys: number[]; color: string }) {
    const points = ys.map((y, i) => `${(i * 200 / (ys.length - 1)).toFixed(1)},${y.toFixed(1)}`).join(' ');
    return <svg viewBox="0 0 200 34" height="34" preserveAspectRatio="none" style={sparkStyle}><polygon points={`0,34 ${points} 200,34`} fill={color} opacity=".14" /><polyline points={points} fill="none" stroke={color} strokeWidth="1.5" /></svg>;
}

export function Heat({ cells }: { cells: [number, string, string][] }) {
    return <div className="hm2">{cells.map(([load, background, ghz], index) => <div key={index}><span>{load}</span><i style={{ background }} /><small>{ghz}</small></div>)}</div>;
}
