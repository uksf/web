import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, ViewEncapsulation, afterRenderEffect, input, output, viewChild } from '@angular/core';
import uPlot from 'uplot';

export interface ChartLine {
    label: string;
    values: (number | null)[];
}

export interface ChartBand {
    from: number;
    to: number;
    level: 'amber' | 'red';
}

const paletteSize = 8;
const syncKey = 'resources';
const ukClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

function escape(text: string): string {
    return text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);
}

@Component({
    selector: 'app-resource-chart',
    template: `<div class="chart-head">
            <span class="chart-title">{{ title() }}</span>
            @for (line of lines(); track line.label) {
                <span class="chart-key"><span class="swatch" [style.background]="'var(--rm-series-' + ($index % palette) + ')'"></span>{{ line.label }}</span>
            }
        </div>
        @if (note()) {
            <div class="chart-note">{{ note() }}</div>
        }
        <div #plot class="plot"></div>`,
    styleUrls: ['./resource-chart.component.scss'],
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ResourceChartComponent implements OnDestroy {
    title = input.required<string>();
    note = input<string>('');
    unit = input<string>('');
    times = input.required<number[]>();
    lines = input.required<ChartLine[]>();
    bands = input<ChartBand[]>([]);
    max = input<number | null>(null);
    height = input<number>(220);
    picked = output<number>();

    readonly palette = paletteSize;
    private plotElement = viewChild.required<ElementRef<HTMLDivElement>>('plot');
    private plot: uPlot | null = null;
    private shape = '';
    private currentBands: ChartBand[] = [];
    private resizeObserver: ResizeObserver | null = null;
    private tooltip: HTMLDivElement | null = null;

    constructor() {
        afterRenderEffect(() => this.render(this.times(), this.lines(), this.bands()));
    }

    ngOnDestroy(): void {
        this.resizeObserver?.disconnect();
        this.plot?.destroy();
    }

    private render(times: number[], lines: ChartLine[], bands: ChartBand[]): void {
        const data: uPlot.AlignedData = [times.map((time) => time / 1000), ...lines.map((line) => line.values)];
        const shape = `${lines.map((line) => line.label).join('|')}#${this.height()}#${this.max()}`;
        if (this.plot && shape === this.shape) {
            this.currentBands = bands;
            this.plot.setData(data);
            return;
        }

        this.plot?.destroy();
        this.shape = shape;
        this.currentBands = bands;
        const element = this.plotElement().nativeElement;
        this.plot = new uPlot(this.options(element, lines), data, element);
        this.observeWidth(element);
    }

    private options(element: HTMLElement, lines: ChartLine[]): uPlot.Options {
        const style = getComputedStyle(element);
        const token = (name: string) => style.getPropertyValue(name).trim();
        const axis = { stroke: token('--rm-axis'), grid: { stroke: token('--rm-grid') }, ticks: { stroke: token('--rm-grid') } };
        const unit = this.unit();
        const max = this.max();
        return {
            width: Math.max(200, element.clientWidth),
            height: this.height(),
            tzDate: (seconds) => uPlot.tzDate(new Date(seconds * 1000), 'Europe/London'),
            cursor: { y: false, points: { show: false }, drag: { x: false, y: false }, sync: { key: syncKey } },
            legend: { show: false },
            scales: { y: { range: (_plot, low, high) => [0, max ?? Math.max(1, high, low)] } },
            axes: [{ ...axis, values: '{HH}:{mm}' }, { ...axis, size: 60, values: (_plot, ticks) => ticks.map((tick) => `${tick}${unit}`) }],
            series: [
                {},
                ...lines.map((line, index) => ({
                    label: line.label,
                    stroke: token(`--rm-series-${index % paletteSize}`),
                    width: 1.5,
                    spanGaps: false,
                    points: { show: false },
                    value: (_plot: uPlot, value: number | null) => (value === null ? '–' : `${value}${unit}`)
                }))
            ],
            hooks: {
                drawClear: [(plot) => this.drawBands(plot, token('--rm-amber-band'), token('--rm-red-band'))],
                ready: [(plot) => this.ready(plot)],
                setCursor: [(plot) => this.showValues(plot)]
            }
        };
    }

    private drawBands(plot: uPlot, amber: string, red: string): void {
        const context = plot.ctx;
        const { top, height } = plot.bbox;
        for (const band of this.currentBands) {
            const left = plot.valToPos(band.from / 1000, 'x', true);
            const right = plot.valToPos(band.to / 1000, 'x', true);
            context.fillStyle = band.level === 'red' ? red : amber;
            context.fillRect(left, top, Math.max(2, right - left), height);
        }
    }

    private ready(plot: uPlot): void {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'chart-values';
        plot.over.appendChild(this.tooltip);
        plot.over.addEventListener('click', () => this.pick(plot));
    }

    private showValues(plot: uPlot): void {
        const index = plot.cursor.idx;
        const left = plot.cursor.left ?? -1;
        if (!this.tooltip) {
            return;
        }
        if (index === null || index === undefined || left < 0) {
            this.tooltip.style.display = 'none';
            return;
        }
        const unit = this.unit();
        const time = ukClock.format(new Date(plot.data[0][index] * 1000));
        const rows = this.lines().map((line, series) => {
            const value = line.values[index];
            const colour = `var(--rm-series-${series % paletteSize})`;
            return `<div><span class="swatch" style="background:${colour}"></span>${escape(line.label)}: <b>${value === null || value === undefined ? '–' : value + unit}</b></div>`;
        });
        this.tooltip.innerHTML = `<div class="time">${time}</div>${rows.join('')}`;
        this.tooltip.style.display = 'block';
        const flip = left > plot.over.clientWidth / 2;
        this.tooltip.style.left = flip ? '' : `${left + 12}px`;
        this.tooltip.style.right = flip ? `${plot.over.clientWidth - left + 12}px` : '';
    }

    private pick(plot: uPlot): void {
        const index = plot.cursor.idx;
        if (index !== null && index !== undefined) {
            this.picked.emit(plot.data[0][index] * 1000);
        }
    }

    private observeWidth(element: HTMLElement): void {
        this.resizeObserver?.disconnect();
        this.resizeObserver = new ResizeObserver(() => this.plot?.setSize({ width: Math.max(200, element.clientWidth), height: this.height() }));
        this.resizeObserver.observe(element);
    }
}
