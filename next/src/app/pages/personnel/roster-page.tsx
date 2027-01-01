import { Link } from 'react-router-dom';
import { Flag } from '../../../ui/flag';
import { useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { PersonnelFrame } from './personnel-frame';

export type RosterAccount = { id: string; name: string; nation: string; rank: string; roleAssignment: string; unitAssignment: string };

function Roster({ members, phone }: { members: RosterAccount[]; phone: boolean }) {
    if (!members.length) return <div className="pn"><div className="est sm"><i className="mi">people_outline</i><b>No members on the roster</b></div></div>;
    if (phone) return <div className="pn p1pl">{members.map(member => <Link to={`/profile/${member.id}`} className="lrow p1pr" key={member.id}><Flag nation={member.nation} /><span className="p1pn"><b>{member.name}</b><span>{[member.rank, member.roleAssignment].filter(Boolean).join(' · ')}</span><span>{member.unitAssignment}</span></span></Link>)}</div>;
    return <div className="pn p1tb">
        <div className="p1tr p1th"><span>Name</span><span>Rank</span><span>Role</span><span>Unit</span></div>
        {members.map(member => <Link to={`/profile/${member.id}`} className="lrow s42 t74 p1tr" key={member.id}><span className="p1n"><Flag nation={member.nation} /><b>{member.name}</b></span><span>{member.rank}</span><span>{member.roleAssignment}</span><span className="p1s">{member.unitAssignment}</span></Link>)}
    </div>;
}

const sampleMembers: RosterAccount[] = rows(14, index => ({ id: String(index), name: words(14, index), nation: '', rank: words(14, index + 1), roleAssignment: words(12, index + 2), unitAssignment: words(16, index + 3) }));

export function RosterPage() {
    const phone = usePhone();
    const query = useApiQuery<RosterAccount[]>('/accounts/roster');
    return <PersonnelFrame tab="roster"><QueryView query={query} failed="The roster did not load" sample={sampleMembers}>{members => <Roster members={members} phone={phone} />}</QueryView></PersonnelFrame>;
}
