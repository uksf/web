import { useLayoutEffect, useRef, useState } from 'react';
import { homeBoards } from './home-boards';
import { navigation } from './home-fixture';
import { CommandOrgMembers } from './command-org-members';
import { CommandOrgUnits } from './command-org-units';
import { CommandOrgRanks } from './command-org-ranks';
import { CommandOrgRoles } from './command-org-roles';
import { CommandOrgTrainingList } from './command-org-training-list';
import { CommandOrgTraining, type TrainingRequest } from './command-org-training';
import { CommandOrgConfirm, type CommandOrgConfirmation } from './command-org-confirm';
import './command-org-confirm.css';
import particles from './command-org-particles.json';
import { Header } from './ui/home-frame';
import { paintCanvas, type SandBoard } from './ui/paint';

const tabs = ['Requests', 'Members', 'Units', 'Ranks', 'Roles', 'Training'];

function Background({ width, height }: { width: number; height: number }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => {
        if (canvas.current) paintCanvas(canvas.current, particles.page as SandBoard);
    }, []);
    return <div className="fx"><canvas ref={canvas} data-sand="page" width={width} height={height} style={{ width, height }} aria-hidden="true" /></div>;
}

export function CommandOrg({ initialMember, initialMode, initialGrouped, unattached = false, initialTraining = false, page = 'members', initialUnit, initialTeamspeak, initialDrag = false, auxiliary = false, initialDuplicate = false, addingRank = false, addingTraining = false, rankMode, confirmation, addingRole = false, tablet = false }: { initialMember?: string; initialMode?: 'All' | 'My CoC' | 'My unit'; initialGrouped?: boolean; unattached?: boolean; initialTraining?: boolean; page?: 'members' | 'units' | 'ranks' | 'roles' | 'training'; initialUnit?: string; initialTeamspeak?: string; initialDrag?: boolean; auxiliary?: boolean; initialDuplicate?: boolean; addingRank?: boolean; addingTraining?: boolean; rankMode?: 'insert' | 'edit'; confirmation?: CommandOrgConfirmation; addingRole?: boolean; tablet?: boolean }) {
    const narrow = tablet || (typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches);
    const [confirm, setConfirm] = useState(confirmation);
    const [roleForm, setRoleForm] = useState(addingRole);
    const [training, setTraining] = useState<TrainingRequest | null>(initialTraining ? { members: ['Sgt.Holloway.P'], training: ['Fast Rope Qualified', 'Night Vision'], action: 'Add' } : null);
    return <><div className="vh command-org"><Background width={narrow ? 768 : 1440} height={narrow ? 1140 : page === 'units' ? 1000 : confirmation ? 900 : page === 'training' ? addingTraining ? 2382 : 2324 : page === 'roles' ? 1660 : page === 'ranks' ? addingRank ? 1622 : rankMode === 'insert' ? 1642 : 1583 : 1200} /><div className="gr" /><Header spec={homeBoards[0]} /><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, name]) => <a href={name === 'Home' ? '/home' : `/${name.toLowerCase()}`} className={name === 'Command' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav><main className="pg"><div className="ph"><div><h1>Command</h1></div></div><nav className="p1tabs">{tabs.map(tab => <a href={`/command/${tab.toLowerCase()}`} className={tab.toLowerCase() === page ? 'on' : ''} key={tab}>{tab}</a>)}</nav>{page === 'members' ? <CommandOrgMembers tablet={narrow} unattached={unattached} initialMember={initialMember} initialMode={initialMode} initialGrouped={initialGrouped} dialogOpen={training !== null} onTraining={(member, records) => setTraining({ members: [member], training: records, action: 'Add' })} /> : page === 'units' ? <CommandOrgUnits initialUnit={initialUnit} initialTeamspeak={initialTeamspeak} initialDrag={initialDrag} auxiliary={auxiliary} initialDuplicate={initialDuplicate} /> : page === 'roles' ? <CommandOrgRoles adding={roleForm} onSubmit={() => setRoleForm(false)} /> : page === 'training' ? <CommandOrgTrainingList adding={addingTraining} /> : <CommandOrgRanks adding={addingRank} mode={rankMode} />}</main>{training ? <CommandOrgTraining fixture={training} onSubmit={() => setTraining(null)} onClose={() => setTraining(null)} /> : null}{confirm ? <CommandOrgConfirm fixture={confirm} onConfirm={() => setConfirm(undefined)} /> : null}</div></div></>;
}
