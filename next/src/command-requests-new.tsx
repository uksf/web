const choices = [
    ['41-Phone-Request-rank', 'stars', '#6fb87a', 'Promote or demote'],
    ['42-Phone-Request-transfer', 'swap_horiz', '#6498d4', 'Transfer'],
    ['43-Phone-Request-role', 'assignment_ind', '#9b85c8', 'Assign role'],
    ['44-Phone-Request-position', 'military_tech', '#b8966c', 'Chain of command position'],
    ['45-Phone-Request-unit-removal', 'group_off', '#d76b7c', 'Unit removal'],
    ['46-Phone-Request-medic', 'medical_services', '#4ab0b8', 'Medic attachment'],
    ['47-Phone-Request-discharge', 'person_off', '#d04444', 'Discharge'],
    ['48-Phone-Update-training', 'school', '#8fb08a', 'Update training'],
];

export function CommandRequestsNew() {
    return <div className="nlx fs"><div className="fsh"><a href="/command-requests/Mobile-21-Phone-Requests" className="ib"><i className="mi">close</i></a><span className="ttl3" style={{ fontSize: 18 }}>New request</span></div><div className="dbd"><div className="fsx"><div className="tl2">{choices.map(([id, icon, colour, label]) => <a key={id} href={`/command-requests/Mobile-${id}`}><i className="mi" style={{ color: colour }}>{icon}</i><span className="f">{label}</span><i className="mi">chevron_right</i></a>)}</div></div></div><span className="f" /></div>;
}
