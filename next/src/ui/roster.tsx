import { Flag } from './flag';

export type Member = { flag: string; name: string; rank: string; role: string; unit: string };

const profile = '/profile';

export function Roster({ members, phone }: { members: Member[]; phone: boolean }) {
    if (phone) return <div className="pn p1pl">{members.map(member => <a href={profile} className="p1pr" key={member.name}><Flag country={member.flag} /><span className="p1pn"><b>{member.name}</b><span>{`${member.rank} · ${member.role}`}</span><span>{member.unit}</span></span></a>)}</div>;
    return <div className="pn p1tb"><div className="p1tr p1th"><span>Name</span><span>Rank</span><span>Role</span><span>Unit</span></div>{members.map(member => <a href={profile} className="p1tr" key={member.name}><span className="p1n"><Flag country={member.flag} /><b>{member.name}</b></span><span>{member.rank}</span><span>{member.role}</span><span className="p1s">{member.unit}</span></a>)}</div>;
}
