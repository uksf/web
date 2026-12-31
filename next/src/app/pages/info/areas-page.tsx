import { SkeletonOf } from '../../skeleton';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { timeAgo } from '../../time';
import { useBoards, useFolders, type FolderMetadata } from './info-api';
import './section.css';

const areas = [
    ['info_outline', 'About', 'Find out more about our unit', '/information/about'],
    ['description', 'Docs', 'Docs for training, guides, etc', '/information/docs'],
    ['view_kanban', 'Boards', 'Task boards for tracking work', '/information/boards'],
] as const;

function recentDocuments(folders: FolderMetadata[]) {
    const names = new Map(folders.map(folder => [folder.id, folder.name]));
    return folders.flatMap(folder => folder.documents.map(document => ({ ...document, folderName: names.get(document.folder) ?? folder.name })))
        .sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
        .slice(0, 4);
}

function RecentDocs() {
    const query = useFolders();
    const documents = recentDocuments(query.data ?? []);
    return <section className="pn hp" aria-label="Recently updated docs"><div className="hh"><span className="k2">Recently updated docs</span><Link to="/information/docs" className="lk">All docs</Link></div>
        {query.isPending ? <SkeletonOf shape="lines" label="Loading docs" /> : query.isError ? <div className="rr"><span>Docs did not load</span></div> : documents.length === 0 ? <div className="rr"><span>No docs yet</span></div>
                        : documents.map(document => <Link to={`/information/docs?folder=${document.folder}&document=${document.id}`} className="lrow s74 rr" key={document.id}><i className="mi">description</i><div>
                <b>{document.name}</b><span>{document.folderName}</span></div><em>{timeAgo(document.lastUpdated)}</em></Link>)}
    </section>;
}

function YourBoards() {
    const query = useBoards();
    const boards = (query.data ?? []).slice(0, 5);
    return <section className="pn hp" aria-label="Your boards"><div className="hh"><span className="k2">Your boards</span><Link to="/information/boards" className="lk">All boards</Link></div>
                {query.isPending ? <SkeletonOf shape="lines" label="Loading boards" /> : query.isError ? <div className="rr"><span>Boards did not load</span></div> : boards.length === 0 ? <div className="rr">
            <span>No boards available</span></div>
                        : boards.map(board => <Link to={`/information/boards/${board.id}`} className="lrow s74 rr" key={board.id}><i className="dot" style={{ background: board.color } as CSSProperties} /><div><b>{board.name}</b>
                <span>{`${board.memberCount} members`}</span></div><i className="mi">chevron_right</i></Link>)}
    </section>;
}

export function AreasPage() {
    const { permissions } = useAuthState();
    const member = permissions.includes('MEMBER');
    return <div className="info info-areas" data-testid="information">
        <div className="ph"><div><h1>Information</h1><div className="sub">Guides, docs, and task boards for the unit</div></div></div>
                <div className="asg">{areas.filter(([, title]) => member || title === 'About').map(([icon, title, detail, href]) => <Link to={href} className="pn as" key={title}><span className="ai">
            <i className="mi">{icon}</i></span><div><b>{title}</b><span>{detail}</span></div></Link>)}</div>
        {member ? <div className="hub"><RecentDocs /><YourBoards /></div> : null}
    </div>;
}
