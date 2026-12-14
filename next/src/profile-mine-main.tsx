import { Fragment, type CSSProperties } from 'react';
import { memberHistory, memberPostings, memberRanks, memberTraining } from './profile-member-data';

const ranks = [['Candidate', 'Dec 2021'], ['Recruit', 'Dec 2021'], ['Officer Cadet (RAF)', 'Apr 2022'], ['Pilot Officer', 'Jul 2022'], ['Flying Officer', 'Jan 2023'], ['Flight Lieutenant', 'Nov 2023'], ['Squadron Leader', 'Mar 2026']];
const postings = [['Joint Special Forces Aviation Wing', 'Jun 2025 to Now'], ['Combat Ready, JSFAW', 'Jul 2022 to Jun 2025'], ['RAF Cranwell', 'Apr 2022 to Jul 2022'], ['Air Troop, Sabre Squadron', 'Jan 2022 to Apr 2022']];
const training = [
    ['Phases', '4/4', ['P1', 'P2', 'P3', 'P4'], 4], ['Medical', '2/5', ['Med 1', 'Med 2', 'Med 3', 'Med 4', 'Med 5'], 2],
    ['Fire support', '1/3', ['FAC'], 1], ['Insertion', '1/4', ['Basic Airborne'], 1], ['Aviation', '6/13', ['Wings', 'Wildcat', 'Merlin', 'Chinook', 'Apache', 'Rotary Naval'], 6], ['Air support', '3/3', ['ATC', 'Air Ops', 'CSAR'], 3],
] as const;
const weekly = [2,3,3,2,1,2,1,2,1,2,3,2,1,3,1,3,1,2,1,1,2,2,3,1,2,3,1,2,2,2,2,0,2,2];
const history = [
    ['2026','military_tech','Promoted to Squadron Leader','Sustained leadership of JSFAW','14 Mar','var(--gold)'],
    ['','badge','Assigned as Commanding Officer JSFAW','Promoted to lead the wing','14 Mar','var(--train)'],
    ['2025','swap_horiz','Transferred to Joint Special Forces Aviation Wing, UKSF','Moving back into JSFAW','22 Jun','var(--ok)'],
    ['2024','badge','Assigned as 2iC JSFAW','Rotary wing qualification complete','3 Feb','var(--train)'],
    ['2023','military_tech','Promoted to Flight Lieutenant','Officer selection passed','18 Nov','var(--gold)'],
    ['','military_tech','Promoted to Flying Officer','Combat ready on three airframes','10 Jan','var(--gold)'],
    ['2022','swap_horiz','Transferred to Combat Ready, Joint Special Forces Aviation Wing','Passed RAF Cranwell','9 Jul','var(--ok)'],
    ['','military_tech','Promoted to Pilot Officer','Passed RAF Cranwell','9 Jul','var(--gold)'],
    ['','swap_horiz','Transferred to RAF Cranwell','Accepted for aviation training','2 Apr','var(--ok)'],
    ['','swap_horiz','Transferred to Air Troop, Sabre Squadron','Passed basic training','15 Jan','var(--ok)'],
    ['2021','how_to_reg','Accepted into UKSF','Application accepted','4 Dec','var(--ok)'],
];
const ribbons = [
    ['Iron Wake','Operation Iron Wake','linear-gradient(90deg,#5b2a2a 0.0% 33.3%, #fec400 33.3% 66.7%, #5b2a2a 66.7% 100.0%)'],
    ['Cold Harbour','Operation Cold Harbour','linear-gradient(90deg,#2b3d55 0.0% 33.3%, #d8d2c4 33.3% 66.7%, #2b3d55 66.7% 100.0%)'],
    ['Long Shadow','Operation Long Shadow','linear-gradient(90deg,#6b5a36 0.0% 20.0%, #2a2a2a 20.0% 40.0%, #c49a4a 40.0% 60.0%, #2a2a2a 60.0% 80.0%, #6b5a36 80.0% 100.0%)'],
    ['Black Tide','Operation Black Tide','linear-gradient(90deg,#1e3a33 0.0% 33.3%, #8fb08a 33.3% 66.7%, #1e3a33 66.7% 100.0%)'],
    ['Kestrel','Operation Kestrel','linear-gradient(90deg,#3a3a3a 0.0% 20.0%, #8aa4c0 20.0% 40.0%, #fec400 40.0% 60.0%, #8aa4c0 60.0% 80.0%, #3a3a3a 80.0% 100.0%)'],
];

function Stats({ values, small = false }: { values: string[][]; small?: boolean }) {
    return <div className={small ? 'sts six' : 'sts'}>{values.map(([value, label]) => <div className={small ? 'stt sm' : 'stt'} key={label}><b>{value}</b><span>{label}</span></div>)}</div>;
}

export function ProfileMineMain({ member = false, publicView = false, phone = false }: { member?: boolean; publicView?: boolean; phone?: boolean }) {
    const content = <>
        <section className="pn rs"><h2>Current posting</h2><div className="post"><dl className="pdl">{(member ? [['Unit','Air Troop'],['Parent','Sabre Squadron'],['Callsign','HAWK 2'],['Position','2iC, 2 Section'],['Role','Section 2iC']] : [['Unit','Joint Special Forces Aviation Wing'],['Parent','UKSF'],['Callsign','VIPER'],['Position','Commanding Officer'],['Role','Commanding Officer JSFAW']]).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div><dl className="pdl pfx">{(member ? [['Enlisted','9 Mar 2023'],['Service','3 yrs 8 mo'],['Operations','58']] : [['Enlisted','4 Dec 2021'],['Service','4 yrs 11 mo'],['Operations','58']]).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
        <section className="pn rs"><h2>Rank and postings</h2><div className="rl"><div className="rkl">{(member ? memberRanks : ranks).map(([rank,date], index) => <div className={index === (member ? 4 : 6) ? 'rk cur' : 'rk'} key={rank}><span className="dot" /><b>{rank}</b><em>{date}</em></div>)}</div></div><div className="tsub">{member ? 'Time in rank: 5 months' : 'Time in rank: 7 months'}</div><div className="trl">{(member ? memberPostings : postings).map(([title,date], index) => <div className={index === 0 ? 'pt cur' : 'pt'} key={title}><div className="tx"><b>{title}</b>{!publicView && <span>{date}</span>}</div></div>)}</div></section>
        <section className="pn rs"><h2>Training and qualifications<em className="cnt">{member ? '13 held' : '17 held'}</em></h2><div className="tgs">{(member ? memberTraining : training).map(([name,count,items,held], group) => <div className="tg" key={name}><div className="tgl">{name}<em>{count}</em></div>{group < 2 ? <div className="lad">{items.map((item, index) => <span className={index < held ? 'stp on' : 'stp'} key={item}><b>{item}</b></span>)}</div> : <div className="chw">{items.map(item => <span className="tch on" key={item}>{item}</span>)}</div>}</div>)}</div>{member && <div className="qrow"><span className="ql">Qualifications</span><span className="tch on"><i className="mi">check</i>Medic</span></div>}</section>
        <section className="pn rs"><h2>Deployments</h2><Stats values={[["58","Operations"],["171","Hours in the field"],["Sat 31 Oct","Last deployed"],["Altis","Most played"]]} /><div className="sbh">Campaigns</div><div className="ribs">{ribbons.map(([name,title,background]) => <span className="rbi" key={name}><span className="rib" title={title} style={{ background }} /><em>{name}</em></span>)}</div><div className="sbh">Attendance since March</div><div className="hm hms"><div className="wks">{weekly.map((value, index) => <i className={`w${value}`} title={`${value === 3 && index === 1 ? 4 : value} nights`} key={index} />)}</div><div className="hmm">{['Mar','Apr','May','Jun','Jul','Aug','Sep','Oct'].map(month => <em key={month}>{month}</em>)}</div><div className="lgd">{['None','1','2','3 or more nights a week'].map((label,index) => <span key={label}><i className={`w${index}`} />{label}</span>)}</div></div>{!publicView && <><div className="sbh">In the field<i className="mi lk">lock</i><em>{member ? 'Only they and command see this' : 'Only you and command see this'}</em></div><Stats small values={[["31%","Accuracy"],["84 km","On foot"],["1,920 km","Flown"],["12","Times wounded"],["7","Times unconscious"],["3","Explosives placed"]]} /></>}</section>
        <section className="pn rs"><h2>Service history</h2><div className="tlh">{(member ? memberHistory : history).map(([year,icon,title,detail,date,color]) => <Fragment key={title}>{year && <div className="yr">{year}</div>}<div className="ev" style={{ '--kc': color } as CSSProperties}><i>{icon}</i><div className="tx"><b>{title}</b>{!publicView && <span>{detail}</span>}</div><em>{date}</em></div></Fragment>)}</div></section>
    </>;
    return phone ? content : <div className="col">{content}</div>;
}
