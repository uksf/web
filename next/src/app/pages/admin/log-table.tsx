import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Select } from '../../../ui/select';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';
import { PageFailed, PageLoading } from '../../states';
import { count } from './format';

export type Paged<T> = { data: T[]; totalCount: number };

export const pageSizes = ['25', '50', '100', '200'] as const;
type PageSize = typeof pageSizes[number];

export type LogQuery<T> = ReturnType<typeof useLogs<T>>;

export function useLogs<T>(path: string, chipKey?: { url: string; api: string; all: number }) {
    const [params, setParams] = useSearchParams();
    const filter = params.get('filter') ?? '';
    const page = Math.max(0, Number(params.get('page') ?? 0) || 0);
    const size = (pageSizes as readonly string[]).includes(params.get('size') ?? '') ? params.get('size') as PageSize : '25';
    const chips = chipKey ? (params.get(chipKey.url) ?? '').split(',').filter(Boolean) : [];
    const [typed, setTyped] = useState(filter);
    const typedRef = useRef(typed);
    const setParamsRef = useRef(setParams);
    typedRef.current = typed;
    setParamsRef.current = setParams;
    const write = (changes: Record<string, string | null>, replace: boolean) => {
        const before = new URLSearchParams(window.location.search);
        const next = new URLSearchParams(window.location.search);
        for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value); else next.delete(key);
        }
        if (next.toString() === before.toString()) return;
        setParamsRef.current(next, { replace });
    };
    const update = (changes: Record<string, string | null>, replace = true) => {
        const cleaned = typedRef.current.trim().toLowerCase();
        const live = new URLSearchParams(window.location.search).get('filter') ?? '';
        const pending: Record<string, string | null> = cleaned === live ? {} : { filter: cleaned || null, page: null };
        write({ ...pending, ...changes }, replace);
    };
    useEffect(() => { setTyped(filter); }, [filter]);
    useEffect(() => {
        const sync = () => setTyped(new URLSearchParams(window.location.search).get('filter') ?? '');
        window.addEventListener('popstate', sync);
        return () => window.removeEventListener('popstate', sync);
    }, []);
    useEffect(() => {
        const cleaned = typed.trim().toLowerCase();
        const timer = setTimeout(() => {
            const current = new URLSearchParams(window.location.search).get('filter') ?? '';
            if (cleaned === current) return;
            write({ filter: cleaned || null, page: null }, false);
        }, 150);
        return () => clearTimeout(timer);
    }, [typed]);
    const query = new URLSearchParams({ page: String(page + 1), pageSize: size, sortDirection: '1', sortField: 'timestamp', filter });
    if (chipKey && chips.length > 0 && chips.length < chipKey.all) query.set(chipKey.api, chips.join(','));
    const result = useApiQuery<Paged<T>>(`${path}?${query}`, { placeholderData: previous => previous });
    useHub('admin', { ReceiveLog: () => void result.refetch() }, () => void result.refetch());
    return {
        result, typed, setTyped, page, size, chips, filtered: !!filter || chips.length > 0,
        setPage: (value: number) => update({ page: value ? String(value) : null }),
        setSize: (value: PageSize) => update({ size: value === '25' ? null : value, page: null }),
        toggleChip: (chip: string) => chipKey && update({ [chipKey.url]: (chips.includes(chip) ? chips.filter(item => item !== chip) : [...chips, chip]).join(',') || null, page: null }),
        clear: () => { setTyped(''); update({ filter: null, page: null, ...(chipKey ? { [chipKey.url]: null } : {}) }); }
    };
}

export function FilterField({ value, onChange, placeholder = 'Filter' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
    return <div className="inp2"><i className="mi">search</i><input data-feedback-secret className={value ? 'val' : 'ph'} placeholder={placeholder} aria-label={placeholder} value={value} onChange={event => onChange(event.target.value)} />{value ? <><span className="f" /><button type="button" className="mi" aria-label="Clear filter" onClick={() => onChange('')}>close</button></> : null}</div>;
}

export function rangeText(page: number, size: number, total: number): string {
    if (!total) return '0 of 0';
    const first = page * size + 1;
    const range = `${count(first)} – ${count(Math.min(total, first + size - 1))}`;
    return total > size ? `${range} of ${count(total)}` : range;
}

export function Pager<T>({ logs, phone }: { logs: LogQuery<T>; phone?: boolean }) {
    const total = logs.result.data?.totalCount ?? 0;
    const size = Number(logs.size);
    const last = Math.max(0, Math.ceil(total / size) - 1);
    const arrows = <><button type="button" className="mi" aria-label="Previous page" disabled={logs.page === 0} onClick={() => logs.setPage(logs.page - 1)}>chevron_left</button><button type="button" className="mi" aria-label="Next page" disabled={logs.page >= last} onClick={() => logs.setPage(logs.page + 1)}>chevron_right</button></>;
    if (phone) return <div className="pgr" style={{ justifyContent: 'space-between', border: 0, padding: 0 }}><span>{rangeText(logs.page, size, total)}</span><span>{arrows}</span></div>;
    return <div className="pgr"><Select value={logs.size} options={pageSizes} onChange={logs.setSize} label="Rows per page">{`Rows per page ${logs.size} `}<i className="mi">arrow_drop_down</i></Select><span>{rangeText(logs.page, size, total)}</span>{arrows}</div>;
}

export const columns = (template: string) => ({ gridTemplateColumns: template }) as CSSProperties;
export const tone = (colour: string) => ({ '--lc': colour }) as CSSProperties;

export function Header({ template, names, tablet }: { template: string; names: string[]; tablet: boolean }) {
    return <div className={tablet ? 'lr lh t8' : 'lr lh'} style={columns(template)}>{names.map(name => <span key={name}>{name}</span>)}</div>;
}

export function Chips({ items, selected, onToggle }: { items: [value: string, label: string, colour: string][]; selected: string[]; onToggle: (value: string) => void }) {
    return <>{items.map(([value, label, colour]) => <button type="button" className={selected.includes(value) ? 'chip sel' : 'chip'} style={tone(colour)} aria-pressed={selected.includes(value)} key={value} onClick={() => onToggle(value)}>{label}</button>)}</>;
}

export function Toolbar<T>({ logs, chips }: { logs: LogQuery<T>; chips?: [string, string, string][] }) {
    const total = logs.result.data?.totalCount;
    return <div className="atb"><FilterField value={logs.typed} onChange={logs.setTyped} />{chips ? <Chips items={chips} selected={logs.chips} onToggle={logs.toggleChip} /> : null}<span className="f" /><span className="cnt">{total === undefined ? '' : `${count(total)} entries`}</span></div>;
}

export function LogBody<T>({ logs, children }: { logs: LogQuery<T>; children: (rows: T[]) => ReactNode }) {
    const { result } = logs;
    if (result.isPending) return <PageLoading />;
    if (result.isError) return <PageFailed title="The log did not load" detail={result.error?.statusCode ? result.error.error : undefined} onRetry={() => void result.refetch()} />;
    if (!result.data.data.length) {
        return logs.filtered
            ? <div className="est"><i className="mi">filter_alt_off</i><b>No entries match the filter</b><span>Try another level or search</span><button type="button" className="b2c" onClick={logs.clear}>Clear filter</button></div>
            : <div className="est"><i className="mi">inbox</i><b>No entries yet</b><span>New entries appear here as they are logged</span></div>;
    }
    return <>{children(result.data.data)}</>;
}

export function CopyEntry({ text, children }: { text: string; children?: ReactNode }) {
    const [copied, setCopied] = useState(false);
    return <div className="lx">{children}<button type="button" className="sb" onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true))}><i className="mi">{copied ? 'check' : 'content_copy'}</i>{copied ? 'Copied' : 'Copy entry'}</button></div>;
}
