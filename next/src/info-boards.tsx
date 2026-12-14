import type { CSSProperties } from 'react';

const boards = [
    ['Campaign: Kestrel Ridge', '7 members', '#2196f3'], ['Website roadmap', '6 members', '#7b1fa2'],
    ['Mission maker modpack requests', '6 members', '#ff9800'], ['Unit Tasks', '4 members', '#ffc107'],
    ['Campaign: Saltmarsh', '4 members', '#4caf50'], ['Campaign: Hollow Crown', '4 members', '#f44336'],
    ['Training calendar', '5 members', '#009688'], ['JSFAW procedures', '3 members', '#616161'],
];

export function Boards({ menu = false, empty = false }: { menu?: boolean; empty?: boolean }) {
    return <><div className="ph"><div><h1>Boards</h1><div className="sub">Task boards you can see. Open one to add or move cards</div></div><span className="f" /><a href="/information/boards/create" className="gd"><i className="mi">add</i>Create board</a></div>{empty ? <div className="pn emp" style={{ padding: '72px 0' }}><i className="mi">view_kanban</i><b>No boards available</b></div> : <div className="bgr">{boards.map(([title, members, color], index) => <div className={`pn bb${menu && index === 0 ? ' mo' : ''}`} style={{ '--bc': color } as CSSProperties} key={title}><div className="bt2"><i className="mi">view_kanban</i>{menu && index === 0 ? <span className="mw"><a href="/information/boards" className="ib" aria-label={`Close options for ${title}`} aria-expanded="true"><i className="mi">more_vert</i></a><div className="mnu"><a href="/information/boards/settings"><i className="mi">settings</i>Settings</a><a href="/information/boards/delete" className="dng"><i className="mi">delete</i>Delete</a></div></span> : <a href="/information/boards/menu" className="ib" aria-label={`Options for ${title}`} aria-expanded="false"><i className="mi">more_vert</i></a>}</div><a href="/information/boards/board" className="bn"><b>{title}</b></a><span><i className="mi">group</i>{members}</span></div>)}</div>}</>;
}
