import { type ComponentProps, type CSSProperties, useState } from 'react';
import { Select } from '../ui/select';
import { AdminFrame } from './frame';
import '../ui/admin-tools.css';

type Tool = [name: string, detail: string, confirm?: [title: string, body: string, action: string]];

const groups: [icon: string, title: string, tools: Tool[], disabled?: boolean][] = [
    ['storage', 'Data', [['Invalidate Data Caches', 'Reloads cached data from the database'], ['Trigger Data Export', 'Starts an export and shows its run ID']]],
    ['forum', 'Discord', [['Get Discord Roles', 'Shows the server roles in a dialog'], ['Update Discord Users', 'Syncs member roles and names to Discord'], ['Delete Discord Github Issue Command', 'Removes the issue slash command']]],
    ['headset_mic', 'TeamSpeak', [['Reload TeamSpeak', 'Reloads the TeamSpeak connection']]],
    ['build', 'Builds', [['Emergency Cleanup Stuck Builds', 'Ends builds that stopped responding', ['Run Emergency Cleanup Stuck Builds', 'Ends every build that stopped responding. A build that is still slow is ended too', 'Run cleanup']]]],
    ['bug_report', 'Debug', [['Test Notification', 'Development builds only']], true],
];

const accounts = ['Pte.Wren.B', 'Pte.Gallagher.S', 'Cpl.Example.A'] as const;

type FrameProps = Omit<ComponentProps<typeof AdminFrame>, 'children' | 'overlay'>;

export function ToolsPage({ frame, running: initialRunning, confirming }: { frame: FrameProps; running?: string; confirming?: string }) {
    const [running, setRunning] = useState(initialRunning);
    const [confirm, setConfirm] = useState(confirming);
    const [account, setAccount] = useState<typeof accounts[number] | ''>('');
    const tool = groups.flatMap(([, , tools]) => tools).find(([name]) => name === confirm);
    const start = ([name, , ask]: Tool) => ask ? setConfirm(name) : setRunning(name);
    const dialog = tool?.[2] ? <><div className="qov" /><div className="qdl" style={{ '--qt': '240px' } as CSSProperties} role="dialog" aria-modal="true" aria-labelledby="tool-confirm"><span className="qic"><i className="mi">build</i></span><h3 id="tool-confirm">{tool[2][0]}</h3><p>{tool[2][1]}</p><div className="qft"><button type="button" className="qb" onClick={() => setConfirm(undefined)}>Cancel</button><button type="button" className="qb r" onClick={() => { setConfirm(undefined); setRunning(tool[0]); }}>{tool[2][2]}</button></div></div></> : null;
    return <AdminFrame {...frame} overlay={dialog}>
        <div className="uid">Your account ID <span className="mono">59e38f1690a4e602b78ae4d4</span></div>
        <div className="tg">{groups.map(([icon, title, tools, disabled]) => <div className="pn tc" key={title}><h3><i className="mi">{icon}</i>{title}</h3>{tools.map(item => <div className="tl" key={item[0]}><div className="f"><b>{item[0]}</b><small>{item[1]}</small></div>{item[0] === running
            ? <button type="button" className="gb run dis" aria-disabled="true"><span className="spin" role="status" aria-label={`${item[0]} running`} />Running</button>
            : <button type="button" className={disabled ? 'gb run dis' : 'gb run'} aria-disabled={disabled || undefined} onClick={disabled ? undefined : () => start(item)}><i className="mi">play_arrow</i>Run</button>}</div>)}</div>)}
            <div className="pn imp"><div className="ar">Super admin only</div><b style={{ fontSize: 15 }}>Impersonate an account</b><Select className="inp2" value={account || accounts[0]} options={accounts} onChange={setAccount} label="Select account to impersonate">{account ? <span className="val">{account}</span> : <span className="ph">Select account to impersonate</span>}<span className="f" /><i className="mi">arrow_drop_down</i></Select><button type="button" className={account ? 'gb' : 'gb dis'} style={{ alignSelf: 'flex-start' }} aria-disabled={!account || undefined}>Impersonate</button></div></div>
    </AdminFrame>;
}

export function ServersPage({ upToDate }: { upToDate?: boolean }) {
    const tone = upToDate ? 'ok' : 'bad';
    const installed = upToDate ? ['25628655', '30 Sep 2026'] : ['24672274', '14 Aug 2026'];
    return <div className="pn st">
        <div className={`sth ${tone}`}><i className="mi">{upToDate ? 'check_circle' : 'error'}</i><div><b>{upToDate ? 'Up to date' : 'Update needed'}</b><small>{upToDate ? 'The installed server build is the latest release' : 'A newer Arma 3 server build is available'}</small></div></div>
        <div className="cmp"><span className="h" /><span className="h">Installed</span><span /><span className="h">Latest</span><span className="l">Build ID</span><span className={`mono ${tone}`}>{installed[0]}</span><i className="mi">chevron_right</i><span className="mono" style={{ color: '#f5f0e6' }}>25628655</span><span className="l">Update date</span><span className={tone}>{installed[1]}</span><i className="mi">chevron_right</i><span>30 Sep 2026</span><span className="l">Arma version</span><span>2.22</span><span /><span /></div>
        {upToDate
            ? <button type="button" className="gd" style={{ alignSelf: 'flex-start', opacity: 0.4 }} aria-disabled="true">Update</button>
            : <div className="upd9"><button type="button" className="gd off" aria-disabled="true">Update</button><small>Stop every server first. 2 servers are running: Main and Dev<br />Update installs the new build for every environment</small></div>}
    </div>;
}
