import { Link } from 'react-router-dom';
import { Flag } from '../../../ui/flag';
import { useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { PersonnelFrame } from './personnel-frame';

export type RosterAccount = { id: string; name: string; nation: string; rank: string; roleAssignment: string; unitAssignment: string };

const nations: Record<string, string> = { GBR: 'United Kingdom', IRL: 'Ireland', NLD: 'Netherlands', USA: 'United States', SWE: 'Sweden', CAN: 'Canada', NOR: 'Norway', DEU: 'Germany' };

function Nation({ code }: { code: string }) {
    const name = nations[code];
    return name ? <Flag country={name} /> : <span className="fl p1nat" role="img" aria-label={code || 'Unknown nation'}>{code}</span>;
}

function Roster({ members, phone }: { members: RosterAccount[]; phone: boolean }) {
    if (!members.length) return <div className="pn"><div className="est sm"><i className="mi">people_outline</i><b>No members on the roster</b></div></div>;
    if (phone) return <div className="pn p1pl">{members.map(member => <Link to={`/profile/${member.id}`} className="lrow s42 p1pr" key={member.id}><Nation code={member.nation} /><span className="p1pn"><b>{member.name}</b><span>{`${member.rank} · ${member.roleAssignment}`}</span><span>{member.unitAssignment}</span></span></Link>)}</div>;
    return <div className="pn p1tb">
        <div className="p1tr p1th"><span>Name</span><span>Rank</span><span>Role</span><span>Unit</span></div>
        {members.map(member => <Link to={`/profile/${member.id}`} className="lrow s42 t74 p1tr" key={member.id}><span className="p1n"><Nation code={member.nation} /><b>{member.name}</b></span><span>{member.rank}</span><span>{member.roleAssignment}</span><span className="p1s">{member.unitAssignment}</span></Link>)}
    </div>;
}

export function RosterPage() {
    const phone = usePhone();
    const query = useApiQuery<RosterAccount[]>('/accounts/roster');
    return <PersonnelFrame tab="roster"><QueryView query={query} failed="The roster did not load">{members => <Roster members={members} phone={phone} />}</QueryView></PersonnelFrame>;
}
