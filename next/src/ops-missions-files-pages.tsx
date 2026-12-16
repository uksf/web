import { DeleteDialog, Icon } from './ops-missions-bits';
import { FileHead, FileRow, FilesPage, FilesTable, FilesToolbar, MapTag, PageButtons, type FilesView } from './ops-missions-files';
import { useState } from 'react';
import { activeFiles, archivedFiles, mapGroups, type MapGroup, type MissionFile } from './ops-missions-files-fixture';
import { scrolledFiles } from './ops-missions-scrolled-fixture';

const counts: [number, number] = [12, 4];

const matches = (file: MissionFile, filter = '') => `${file.name} ${file.map}`.toLowerCase().includes(filter.toLowerCase());

export function MissionFiles({ view: start = {}, archived = archivedFiles, fileCounts = counts, initiallyScrolled }: { view?: FilesView; archived?: MissionFile[]; fileCounts?: [number, number]; initiallyScrolled?: boolean }) {
    const [view, setView] = useState(start);
    const files = (view.archived ? archived : activeFiles).filter(file => matches(file, view.filter));
    const table = files.length ? <FilesTable files={files} archived={view.archived} /> : <NoMatch filter={view.filter ?? ''} />;
    return <FilesPage initiallyScrolled={initiallyScrolled}><FilesToolbar view={view} counts={fileCounts} onView={setView} />{view.grouped ? <GroupedFiles files={files} open="Chernarus" /> : table}</FilesPage>;
}

function NoMatch({ filter }: { filter: string }) {
    return <div className="pn tbl"><FileHead /><div className="empty3"><Icon name="search_off" /><b>No missions match "{filter}"</b><span>Try a mission name or a map</span></div></div>;
}

export function MissionFilesDrop() {
    return <FilesPage><FilesToolbar view={{}} counts={counts} /><div className="drop"><Icon name="upload_file" /><b>Drop missions to upload them</b><span>Only .pbo files upload. Up to 50 MB in total</span></div></FilesPage>;
}

export function MissionFilesNoMatch({ filter }: { filter: string }) {
    return <FilesPage><FilesToolbar view={{ filter }} counts={counts} /><NoMatch filter={filter} /></FilesPage>;
}

function GroupHead({ group, count, open, onToggle }: { group: MapGroup; count: number; open: boolean; onToggle: () => void }) {
    return <button type="button" className="fh3" aria-expanded={open} onClick={onToggle}><Icon name={open ? 'expand_more' : 'chevron_right'} /><MapTag map={group.map} colour={group.colour} /><small>{count}</small><span className="f" /><span className="dim">{group.lastUpload}</span></button>;
}

function GroupedFiles({ files, open: start }: { files: MissionFile[]; open: string }) {
    const [open, setOpen] = useState(start);
    return <div className="fold3">{mapGroups.map(group => {
        const rows = files.filter(file => file.map === group.map);
        const toggle = () => setOpen(group.map === open ? '' : group.map);
        return group.map === open
            ? <div className="gp3" key={group.map}><GroupHead group={group} count={rows.length} open onToggle={toggle} /><div className="pn tbl"><FileHead withMap={false} />{rows.map(file => <FileRow file={file} withMap={false} key={file.name} />)}</div></div>
            : <GroupHead group={group} count={rows.length} open={false} onToggle={toggle} key={group.map} />;
    })}</div>;
}

export function MissionFilesGrouped() {
    return <MissionFiles view={{ grouped: true }} />;
}

export function MissionFilesArchived() {
    return <FilesPage><FilesToolbar view={{ archived: true }} counts={[12, 593]} /><FilesTable files={archivedFiles} archived /><PageButtons range="1 – 50 of 593" pages={[1, 2, 3, null, 12]} current={1} /></FilesPage>;
}

export function MissionFilesScrolled() {
    return <MissionFiles initiallyScrolled view={{ archived: true }} archived={[...archivedFiles, ...scrolledFiles]} fileCounts={[12, 593]} />;
}

export function MissionFilesDelete() {
    return <FilesPage dialog={<DeleteDialog title="Delete kr_iron_wake_3.Chernarus.pbo?" summary="Iron Wake 3 uses this file" detail="It is scheduled for Sat 12 Dec and cannot launch without a mission file" action="Delete mission file" />}><FilesToolbar view={{}} counts={counts} /><FilesTable files={activeFiles} /></FilesPage>;
}

export function AfterActionReplays({ src }: { src: string }) {
    return <div className="p1body aarw"><iframe className="aar" title="OCAP after-action replays" src={src} /></div>;
}
