import './pager.css';

const number = new Intl.NumberFormat('en-GB');

export function Pager({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (page: number) => void }) {
    if (!total) return null;
    const first = page * size + 1;
    const last = Math.min(total, first + size - 1);
    return <nav className="pager" aria-label="Pages">
        <span data-testid="pager-range">{`${number.format(first)} – ${number.format(last)} of ${number.format(total)}`}</span>
        <button type="button" aria-label="Previous page" disabled={page <= 0} onClick={() => onPage(page - 1)}><i aria-hidden="true">chevron_left</i></button>
        <button type="button" aria-label="Next page" disabled={last >= total} onClick={() => onPage(page + 1)}><i aria-hidden="true">chevron_right</i></button>
    </nav>;
}
