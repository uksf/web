import { useState } from 'react';
import { useBoardWidth } from './auth-shell';
import { applicants, me } from './rec-fixture';
import { activeRecruiters, ActivityPanel, ApplicantCard, History, Marker, PhoneCard, StatisticsPanel, TakingPanel } from './rec-parts';
import { DeskChrome, PhoneChrome } from './section-chrome';
import sand from './rec-sand.json';
import './ui/rec.css';
import './ui/rec-dialog.css';
import './ui/rec-phone.css';

export type RecruitmentProps = { lead?: boolean; empty?: boolean; width?: number };

function DeskRecruitment({ lead, empty }: { lead: boolean; empty: boolean }) {
    const height = empty ? 1200 : 1400;
    const yours = applicants.filter(item => item.recruiter === me);
    const others = applicants.filter(item => item.recruiter !== me);
    return <DeskChrome scope="rec" active="Recruitment" sand="desk" board={sand.desk} width={1440} height={height}>
        <main className="pg">
            <div className="ph"><div><h1>Recruitment</h1></div></div>
            <div className="rc">
                <div className="rcm">
                    {empty ? <>
                        <div className="rch">Active applications<small>0</small></div>
                        <div className="pn rcempty"><i className="mi">inbox</i><b>No active applications</b><small>New applications show here when an applicant submits</small></div>
                    </> : <>
                        <div className="rch">Yours<small>{yours.length}</small></div>
                        {yours.map(item => <ApplicantCard key={item.id} applicant={item} />)}
                        <div className="rch">Other applications<small>{others.length}</small></div>
                        {others.map(item => <ApplicantCard key={item.id} applicant={item} />)}
                    </>}
                    <div style={{ height: 6 }} />
                    <div className="rch">History</div>
                    <History />
                </div>
                <div className="rcs">
                    <TakingPanel />
                    <ActivityPanel lead={lead} empty={empty} />
                    <StatisticsPanel />
                </div>
            </div>
        </main>
    </DeskChrome>;
}

function PhoneRecruitment({ lead }: { lead: boolean }) {
    const [tab, setTab] = useState('Applications');
    const yours = applicants.filter(item => item.recruiter === me);
    const others = applicants.filter(item => item.recruiter !== me);
    const tabLink = (label: string, count?: number) => <a role="tab" tabIndex={0} aria-selected={tab === label} className={tab === label ? 'on' : undefined} onClick={() => setTab(label)}>{label}{count === undefined ? null : <small>{count}</small>}</a>;
    return <PhoneChrome scope="recp" sand="phone" board={sand.phone} width={375} height={1150}>
        <main className="pg">
            <div className="ph"><div><h1>Recruitment</h1></div></div>
            <div className="p1body pq">
                <nav className="pseg" role="tablist">{tabLink('Applications', applicants.length)}{tabLink('History')}{tabLink('Statistics')}</nav>
                <div className="rch">Yours<small>{yours.length}</small></div>
                {yours.map(item => <PhoneCard key={item.id} applicant={item} />)}
                <div className="rch">Other applications<small>{others.length}</small></div>
                {others.map(item => <PhoneCard key={item.id} applicant={item} />)}
                <TakingPanel />
                <div className="pn rcq"><h3>SR1 activity</h3><div>{activeRecruiters(false).map(item => <div className="pav" key={item.name}><Marker recruiter={item} lead={lead} /><div><b>{item.name}</b><small>{`${item.active} active · ${item.accepted} accepted · ${item.rejected} rejected · ${item.active + item.accepted + item.rejected} total`}</small></div></div>)}</div></div>
            </div>
        </main>
    </PhoneChrome>;
}

export function Recruitment({ lead = true, empty = false, width }: RecruitmentProps) {
    const phone = useBoardWidth(width) < 600;
    return phone ? <PhoneRecruitment lead={lead} /> : <DeskRecruitment lead={lead} empty={empty} />;
}
