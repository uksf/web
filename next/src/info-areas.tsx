const areas = [
    ['info_outline', 'About', 'Find out more about our unit', '/information/about'],
    ['description', 'Docs', 'Docs for training, guides, etc', '/information/docs'],
    ['view_kanban', 'Boards', 'Task boards for tracking work', '/information/boards'],
];
const docs = [
    ['Casualty care SOP', 'Medical', '3 days ago'], ['Week 3: Section battle drills', 'Basic Training', '1 week ago'],
    ['Medic kit list', 'Medical', '2 weeks ago'], ['Week 1: Fieldcraft', 'Basic Training', '1 month ago'],
];
const boards = [
    ['Campaign: Kestrel Ridge', '7 members', '#2196f3'], ['Website roadmap', '6 members', '#7b1fa2'],
    ['Mission maker modpack requests', '6 members', '#ff9800'], ['Unit Tasks', '4 members', '#ffc107'],
    ['Campaign: Saltmarsh', '4 members', '#4caf50'],
];

export function InfoAreas() {
    return <><div className="ph"><div><h1>Information</h1><div className="sub">Guides, docs, and task boards for the unit</div></div></div><div className="asg">{areas.map(([icon, title, detail, href]) => <a href={href} className="pn as" key={title}><span className="ai"><i className="mi">{icon}</i></span><div><b>{title}</b><span>{detail}</span></div></a>)}</div><div className="hub"><section className="pn hp"><div className="hh"><span className="k2">Recently updated docs</span><a href="/information/docs" className="lk">All docs</a></div>{docs.map(([title, folder, time]) => <a href="/information/docs/document" className="rr" key={title}><i className="mi">description</i><div><b>{title}</b><span>{folder}</span></div><em>{time}</em></a>)}</section><section className="pn hp"><div className="hh"><span className="k2">Your boards</span><a href="/information/boards" className="lk">All boards</a></div>{boards.map(([title, members, color]) => <a href="/information/boards/board" className="rr" key={title}><i className="dot" style={{ background: color }} /><div><b>{title}</b><span>{members}</span></div><i className="mi">chevron_right</i></a>)}</section></div></>;
}
