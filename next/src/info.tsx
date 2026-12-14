import { InfoAreas } from './info-areas';
import { InfoPhone } from './info-phone';
import { About, AboutCanvas } from './info-about';
import { Docs } from './info-docs';
import { Boards } from './info-boards';
import { BoardForm } from './info-board-form';
import { Kanban } from './info-kanban';
import { CardDetails } from './info-card';
import { FolderForm } from './info-folder-form';
import { useLayoutEffect, useRef } from 'react';
import sand from './info-sand.json';
import { paintCanvas } from './ui/paint';
import { Header } from './ui/home-frame';
import { homeSpec } from './home-boards';

const nav = [
    ['home', 'Home', '/home'], ['memory', 'Units', '/units'], ['public', 'Operations', '/operations'],
    ['people', 'Personnel', '/personnel'], ['person_add', 'Recruitment', '/recruitment'],
    ['call_split', 'Command', '/command'], ['settings', 'Admin', '/admin'], ['build', 'Modpack', '/modpack'],
    ['layers', 'Information', '/information'],
];
function InfoCanvas() {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, sand.page); }, []);
    return <canvas ref={ref} data-sand="page" width={1440} height={900} style={{ width: 1440, height: 900 }} aria-hidden="true" />;
}

export function Info({ about = false, docs: showDocs = false, folder = false, document = false, newFolder = false, newDocument = false, treeHidden = false, boards: showBoards = false, boardMenu = false, emptyBoards = false, deniedBoard = false, newBoard = false, kanban = false, card = false, editing = false, boardSettings = false, phone = typeof window !== 'undefined' && window.innerWidth <= 640 }: { about?: boolean; docs?: boolean; folder?: boolean; document?: boolean; newFolder?: boolean; newDocument?: boolean; treeHidden?: boolean; boards?: boolean; boardMenu?: boolean; emptyBoards?: boolean; deniedBoard?: boolean; newBoard?: boolean; kanban?: boolean; card?: boolean; editing?: boolean; boardSettings?: boolean; phone?: boolean }) {
    if (phone && !about && !folder && !newFolder && !newDocument && !treeHidden && !boardMenu && !emptyBoards && !newBoard && !boardSettings && !deniedBoard) return <InfoPhone docs={showDocs} document={document} boards={showBoards} kanban={kanban} card={card} />;
    return <div className={`vh info${about ? " info-about" : ""}`}><div className="fx">{about ? <AboutCanvas kind="page" /> : <InfoCanvas />}</div><div className="gr" /><Header spec={homeSpec('Home-1-Home')} /><div className="vh-b"><nav className="vh-n">{nav.map(([icon, name, href]) => <a href={href} className={name === 'Information' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav><main className={`pg${showDocs ? ' flush' : ''}`}>{about ? <About /> : showDocs ? <Docs folder={folder} document={document} newDocument={newDocument} treeHidden={treeHidden} editing={editing} /> : showBoards ? <Boards menu={boardMenu} empty={emptyBoards} /> : kanban ? <Kanban avatars={boardSettings || card} /> : deniedBoard ? <div className="emp" style={{ height: 600 }}><i className="mi">lock</i><b>You don't have access to this board</b><a href="/information/boards" className="gb"><i className="mi">arrow_back</i>Back to Boards</a></div> : <InfoAreas />}</main></div>{card && <CardDetails />}{(newFolder || newDocument) && <FolderForm document={newDocument} initial={{ name: '', owner: 'Maj.Ashworth.R', minimumRank: '', units: ['Sabre Squadron'], members: ['Sgt.Holloway.P'], includeSubunits: true }} onSubmit={() => { window.location.href = '/information/docs'; }} onClose={() => { window.location.href = '/information/docs'; }} />}{newBoard && <BoardForm initial={{ name: '', colour: '', units: [], members: [], includeSubunits: false }} onSubmit={() => { window.location.href = '/information/boards'; }} onClose={() => { window.location.href = '/information/boards'; }} />}{boardSettings && <BoardForm settings initial={{ name: 'Unit Tasks', colour: '#ffc107', units: ['Air Troop', 'Support Element'], members: ['Lt.Varley.M', 'Cpl.Okafor.N'], includeSubunits: false }} onSubmit={() => { window.location.href = '/information/boards/board'; }} onClose={() => { window.location.href = '/information/boards/board'; }} />}</div>;
}
