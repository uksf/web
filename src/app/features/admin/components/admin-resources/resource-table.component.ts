import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MatSort, MatSortHeader, Sort, SortDirection } from '@angular/material/sort';
import { MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef, MatTable } from '@angular/material/table';
import { MatTooltip } from '@angular/material/tooltip';

export interface TableColumn<T> {
    id: string;
    header: string;
    width: string;
    text: (row: T) => string;
    sub?: (row: T) => string;
    sort?: (row: T) => number | string | null;
    hint?: string;
    strong?: boolean;
}

export interface TableRow<T> {
    key: string;
    data: T;
    level?: string;
    muted?: boolean;
    children?: TableRow<T>[];
}

interface ShownRow<T> extends TableRow<T> {
    indent: boolean;
}

@Component({
    selector: 'app-resource-table',
    templateUrl: './resource-table.component.html',
    styleUrls: ['./resource-table.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        MatTable,
        MatSort,
        MatSortHeader,
        MatColumnDef,
        MatHeaderCellDef,
        MatHeaderCell,
        MatCellDef,
        MatCell,
        MatHeaderRowDef,
        MatHeaderRow,
        MatRowDef,
        MatRow,
        MatTooltip
    ]
})
export class ResourceTableComponent<T> {
    columns = input.required<TableColumn<T>[]>();
    rows = input.required<TableRow<T>[]>();
    sortBy = input<string>('');
    sortDirection = input<SortDirection>('desc');
    clickable = input(false);
    limit = input<number | null>(null);
    rowClicked = output<T>();

    private chosen = signal<Sort | null>(null);
    sort = computed<Sort>(() => this.chosen() ?? { active: this.sortBy(), direction: this.sortDirection() });
    columnIds = computed(() => this.columns().map((column) => column.id));
    shown = computed(() => {
        const column = this.columns().find((candidate) => candidate.id === this.sort().active);
        const order = (rows: TableRow<T>[]) => (column?.sort && this.sort().direction ? sortRows(rows, column.sort, this.sort().direction) : rows);
        const top = order(this.rows());
        return (this.limit() === null ? top : top.slice(0, this.limit())).flatMap((row): ShownRow<T>[] => [{ ...row, indent: false }, ...order(row.children ?? []).map((child) => ({ ...child, indent: true }))]);
    });

    readonly trackRow = (_index: number, row: ShownRow<T>) => row.key;

    firstDirection(column: TableColumn<T>): SortDirection {
        const first = this.rows()[0];
        return first && typeof column.sort?.(first.data) === 'string' ? 'asc' : 'desc';
    }

    sorted(sort: Sort): void {
        this.chosen.set(sort);
    }
}

export function sortRows<T>(rows: TableRow<T>[], key: (row: T) => number | string | null, direction: SortDirection): TableRow<T>[] {
    const sign = direction === 'asc' ? 1 : -1;
    return [...rows].sort((left, right) => {
        const a = key(left.data);
        const b = key(right.data);
        if (a === null || b === null) {
            return a === b ? 0 : a === null ? 1 : -1;
        }
        return sign * (typeof a === 'string' ? a.localeCompare(String(b), undefined, { numeric: true }) : a - (b as number));
    });
}
