import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Icon, Pill } from './ops-missions-bits';
import type { LastPlayed, MissionFile } from './ops-missions-files-fixture';

export type FilesView = { filter?: string; archived?: boolean; grouped?: boolean; uploading?: string };

const columns = (withMap: boolean): CSSProperties => ({ gridTemplateColumns: withMap ? '140px 1fr 90px 160px 360px 120px' : '1fr 90px 160px 360px 120px' });

export const pressKeys = (action: () => void) => (event: KeyboardEvent) => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); action(); }
};

export function MapTag({ map, colour }: { map: string; colour: string }) {
    return <span className="mp" style={{ '--c': colour } as CSSProperties}><i />{map}</span>;
}

export function Last({ last }: { last: LastPlayed }) {
    return <span className="lp">{last.date ? <span>{last.date}</span> : <span className="np">Not played</span>}{last.pill ? <Pill status={last.pill[1]} label={last.pill[0]} /> : null}{last.times ? <small>{last.times}</small> : null}</span>;
}

export function FileRow({ file, withMap = true, archived = false, onDelete }: { file: MissionFile; withMap?: boolean; archived?: boolean; onDelete?: (file: MissionFile) => void }) {
    return (
        <div className="tr" style={columns(withMap)}>
            {withMap ? <span><MapTag map={file.map} colour={file.colour} /></span> : null}
            <span className="nm">{file.name}</span><span className="dim">{file.size}</span><span className="mono">{file.uploaded}</span>
            <Last last={file.last} />
            <span className="acts3"><a className="ib3" href={`/missions/${file.name}.pbo`} download aria-label={`Download ${file.name}`}><Icon name="download" /></a><button type="button" className="ib3" aria-label={`${archived ? 'Restore' : 'Archive'} ${file.name}`}><Icon name={archived ? 'unarchive' : 'archive'} /></button><button type="button" className="ib3" aria-label={`Delete ${file.name}`} onClick={() => onDelete?.(file)}><Icon name="delete_outline" className="dlx" /></button></span>
        </div>
    );
}

export function FileHead({ withMap = true }: { withMap?: boolean }) {
    return <div className="tr th" style={columns(withMap)}>{withMap ? <span>Map</span> : null}<span>Mission</span><span>Size</span><span className="so">Uploaded <Icon name="arrow_downward" /></span><span>Last played</span><span /></div>;
}

export function FilesToolbar({ view, counts, onView }: { view: FilesView; counts: [number, number]; onView?: (view: FilesView) => void }) {
    const set = (next: FilesView) => onView?.({ ...view, ...next });
    const segment = (archived: boolean, label: string, count: number) => <span className={!!view.archived === archived ? 'on' : ''} role="radio" aria-checked={!!view.archived === archived} tabIndex={!!view.archived === archived ? 0 : -1} onClick={() => set({ archived })} onKeyDown={pressKeys(() => set({ archived }))}>{label} <small>{count}</small></span>;
    return (
        <div className="mtb">
            <div className="inp3"><Icon name="search" /><input className={view.filter ? 'val' : undefined} placeholder="Filter by mission or map" aria-label="Filter by mission or map" value={view.filter ?? ''} onChange={event => set({ filter: event.target.value })} /></div>
            <span className="seg3" role="radiogroup" aria-label="Mission files">{segment(false, 'Active', counts[0])}{segment(true, 'Archived', counts[1])}</span>
            <span className={view.grouped ? 'tgl on' : 'tgl'} role="switch" aria-checked={!!view.grouped} tabIndex={0} onClick={() => set({ grouped: !view.grouped })} onKeyDown={pressKeys(() => set({ grouped: !view.grouped }))}><Icon name="workspaces" />Group by map</span>
            <span className="f" />
            {view.grouped ? <button type="button" className="b2"><Icon name="unfold_more" />Open all</button> : null}
            {view.uploading
                ? <button type="button" className="b1 busy" disabled><Icon name="autorenew" className="spin" />{`Uploading ${view.uploading}`}</button>
                : <button type="button" className="b1"><Icon name="upload" />Upload missions</button>}
        </div>
    );
}

export function FilesPage({ children, dialog, initiallyScrolled = false }: { children: ReactNode; dialog?: ReactNode; initiallyScrolled?: boolean }) {
    const [scrolled, setScrolled] = useState(initiallyScrolled);
    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 100);
        update();
        window.addEventListener('scroll', update, { passive: true });
        return () => window.removeEventListener('scroll', update);
    }, []);
    return <div className={`p1body mission-files-page${scrolled ? ' is-scrolled' : ''}`}><div className="rel"><div className="ms">{children}</div>{dialog ? <><div className="ovl" />{dialog}</> : null}</div>{scrolled ? <button type="button" className="top3" onClick={() => window.scrollTo({ top: 0 })}><Icon name="arrow_upward" />Back to top</button> : null}</div>;
}

export function FilesTable({ files, archived = false }: { files: MissionFile[]; archived?: boolean }) {
    return <div className="pn tbl" aria-label={archived ? 'Archived mission files' : 'Active mission files'}><FileHead /><div className="rows3">{files.map(file => <FileRow file={file} archived={archived} key={file.name} />)}</div></div>;
}

export function PageButtons({ range, pages, current }: { range: string; pages: (number | null)[]; current: number }) {
    return (
        <div className="hpg">
            <span className="lbl">{range}</span>
            <button type="button" aria-label="Previous page"><Icon name="chevron_left" /></button>
            {pages.map((page, index) => page === null ? <span key={`gap${index}`}>…</span> : <button type="button" className={page === current ? 'on' : undefined} aria-current={page === current ? 'page' : undefined} key={page}>{page}</button>)}
            <button type="button" aria-label="Next page"><Icon name="chevron_right" /></button>
        </div>
    );
}
