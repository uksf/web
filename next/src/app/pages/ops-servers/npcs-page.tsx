import { useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { loadFailed } from '../../query';
import { PageFailed, PageLoading } from '../../states';
import { ConfirmDialog } from './dialogs';
import { groupsOf, useSamplePlayer, useVoiceActions, useVoices } from './npcs-data';
import { MoodSummary, VoiceDetail, type VoiceActions } from './npcs-detail';
import { deleteVoiceText, groupName, listedSamples, matchesFilter, moodLabel, readyCount, type NpcVoice, type VoiceGroup } from './npcs-model';
import { UploadVoice } from './npcs-upload';
import { OpsFrame, useOpsLayout, type OpsLayout } from './ops-frame';

const voiceLink = (id: string) => `?voice=${encodeURIComponent(id)}`;
type Deleting = { voice: NpcVoice; title: string; lead: string; detail: string; action: string };

const Hint = () => <div className="hint4">Put a voice ID in an NPC's <b>Voice</b> field in 3DEN. Each voice has five moods made from its source sample. The NPC changes mood as the conversation goes</div>;

function Filter({ value, count, phone, onChange }: { value: string; count: number; phone: boolean; onChange: (value: string) => void }) {
    const input = <div className="inp3" style={phone ? { width: 'auto' } : undefined}><i className="mi">search</i>
        <input className={value ? 'val' : undefined} value={value} placeholder="Filter by name or voice ID" aria-label="Filter voices"
        onChange={event => onChange(event.target.value)} /></div>;
    if (phone) return <>{input}<div className="mtb"><span className="cnt4">{`${count} voices`}</span><span className="f" /><Link className="b1" to="?upload=1"><i className="mi">add</i>Upload voice</Link></div></>;
    return <div className="mtb">{input}<span className="cnt4">{`${count} voices`}</span></div>;
}

function VoiceList({ rows, selected }: { rows: VoiceGroup[]; selected?: string }) {
    return <div className="pn vl4 list-rows" data-testid="voice-list"><div className="add10"><Link to="?upload=1"><i className="mi">add</i>Upload voice</Link></div>
        {rows.map(group => <Link className={group.voiceId === selected ? 'lrow s74 p3 on' : 'lrow s74 p3'} aria-current={group.voiceId === selected ? 'true' : undefined}
        to={voiceLink(group.voiceId)} key={group.voiceId}><b>{groupName(group)}</b><small>{group.voiceId}</small><MoodSummary group={group} /></Link>)}</div>;
}

function VoicePick({ rows, group }: { rows: VoiceGroup[]; group: VoiceGroup }) {
    const [open, setOpen] = useState(false);
    const menu = open ? <div className="dd" role="menu" aria-label="Voice" style={{ left: 0, right: 0, top: 52 }}>
        {rows.map(row => <Link className={row.voiceId === group.voiceId ? 'o on' : 'o'} role="menuitem" to={voiceLink(row.voiceId)} key={row.voiceId}
        onClick={() => setOpen(false)}><b>{groupName(row)}</b><span className="f" /><small>{row.voiceId}</small></Link>)}</div> : null;
    return <div className="pk8" style={{ position: 'relative' }}><button type="button" className="sel" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="lb">Voice</span><b>{groupName(group)}</b><span className="f" /><small>{`${readyCount(group)} of 5 moods ready`}</small>
        <i className="mi">expand_more</i></button><Link className="add" to="?upload=1"><i className="mi">add</i>Upload voice</Link>{menu}</div>;
}

function GenerationError({ message, onRetry, onClose }: { message: string; onRetry: () => void; onClose: () => void }) {
    return <div className="bn" role="alert" style={{ '--c': '#ef8a80' } as CSSProperties}>
        <div className="bh"><i className="mi">error</i><span><b>Mood generation could not start</b> <small data-feedback-secret>{`· ${message}`}</small></span>
        <span className="f" /><button type="button" className="b2" onClick={onRetry}>Try again</button>
        <button type="button" className="ib3 icb" aria-label="Dismiss" onClick={onClose}><i className="mi">close</i></button></div></div>;
}

function NpcsView({ groups, layout, refetch }: { groups: VoiceGroup[]; layout: OpsLayout; refetch: () => void }) {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { account, permissions } = useAuthState();
    const admin = permissions.includes('ADMIN');
    const [filter, setFilter] = useState('');
    const [deleting, setDeleting] = useState<Deleting | null>(null);
    const phone = layout === 'phone';
    const rows = groups.filter(group => matchesFilter(group, filter));
    const uploading = params.get('upload') === '1';
    const chosen = rows.find(group => group.voiceId === params.get('voice'));
    const group = uploading ? undefined : chosen ?? (phone ? undefined : rows[0]);
    const player = useSamplePlayer(listedSamples(group));
    const actions = useVoiceActions(refetch);
    const manage = (target: VoiceGroup) => admin || (!!account && (target.base ?? target.moods.find(mood => mood.variant)?.variant)?.ownerId === account.id);
    const voiceActions = (target: VoiceGroup): VoiceActions => ({
        canManage: manage(target), busy: actions.running(target.voiceId), running: (action, mood) => actions.running(target.voiceId, action, mood), playing: player.playing, loading: player.loading, onPlay: player.toggle,
        onGenerate: list => void actions.generate(target.voiceId, list), onUploadMood: (mood, file) => void actions.uploadMood(target, mood, file),
        onDeleteVoice: () => target.base && setDeleting({ voice: target.base, ...deleteVoiceText(target), action: 'Delete voice' }),
        onDeleteMood: mood => mood.variant && setDeleting({ voice: mood.variant, title: `Delete the ${moodLabel(mood.mood)} mood of ${groupName(target)}?`,
            lead: 'The NPC uses the source sample for this mood', detail: mood.variant.voiceId, action: 'Delete mood' })
    });
    const uploaded = (voice: NpcVoice | null, generate: boolean) => {
        if (!voice) { navigate(-1); return; }
        if (generate) void actions.generate(voice.voiceId, []);
        else refetch();
        navigate(voiceLink(voice.voiceId), { replace: true });
    };
    const upload = <UploadVoice takenIds={groups.map(item => item.voiceId)} phone={phone} onDone={uploaded} />;
    const confirmDelete = (voice: NpcVoice) => {
        setDeleting(null);
        void actions.remove(voice).then(removed => { if (removed && new URLSearchParams(window.location.search).get('voice') === voice.voiceId) navigate('?', { replace: true }); });
    };
    const confirm = deleting ? { icon: 'delete_outline', title: deleting.title, lead: deleting.lead, detail: deleting.detail, action: deleting.action, actionIcon: 'delete_outline' } : null;
    const dialog = deleting && confirm ? <ConfirmDialog confirm={confirm} onCancel={() => setDeleting(null)} onConfirm={() => confirmDelete(deleting.voice)} /> : null;
    const banner = actions.failure ? <GenerationError message={actions.failure.message} onRetry={actions.failure.retry} onClose={actions.clearFailure} /> : null;
    if (phone) {
        const body = uploading ? upload : group
            ? <VoiceDetail group={group} actions={voiceActions(group)} phone />
            : <div className="ph4"><Filter value={filter} count={rows.length} phone onChange={setFilter} /><Hint />{banner}
            <div className="pl4" data-testid="voice-list">
            {rows.map(row => <Link className="lrow s56 p5" to={voiceLink(row.voiceId)} key={row.voiceId}><b>{groupName(row)}</b><small>{row.voiceId}</small><MoodSummary group={row} /></Link>)}</div>
            {groups.length ? null : <div className="emp10"><i className="mi">record_voice_over</i>
            <b>There are no voices yet</b><span>Upload a voice sample to add the first one</span></div>}</div>;
        return <div className="p1body"><div className="rel"><div className="qo">{group && banner ? <div className="pd4">{banner}</div> : null}{body}</div>{dialog}</div></div>;
    }
    const detail = uploading ? upload
        : !groups.length ? <div className="pn dt4"><div className="emp10"><i className="mi">record_voice_over</i><b>There are no voices yet</b><span>Upload a voice sample to add the first one</span></div></div>
            : group ? <VoiceDetail key={group.voiceId} group={group} actions={voiceActions(group)} phone={false} />
                : <div className="pn dt4"><div className="empty3"><i className="mi">search_off</i><b>{`No voices match "${filter}"`}</b><span>Try a name or a voice ID</span></div></div>;
    const list = layout === 'tablet' && group ? <VoicePick rows={rows} group={group} /> : <VoiceList rows={rows} selected={group?.voiceId} />;
    return <div className="p1body"><div className="rel"><div className="nv">
        <Filter value={filter} count={rows.length} phone={false} onChange={setFilter} /><Hint />{banner}
        <div className="ld4">{list}{detail}</div></div>{dialog}</div></div>;
}

export function NpcsPage() {
    const layout = useOpsLayout();
    const voices = useVoices();
    const refetch = () => voices.refetch();
    const content = voices.isPending ? <div className="p1body"><PageLoading shape="split" label="Loading NPC voices" /></div>
        : !voices.data || loadFailed(voices) ? <PageFailed title="The NPC voices did not load" detail={voices.error?.statusCode ? voices.error.error : undefined} onRetry={refetch} />
            : <NpcsView groups={groupsOf(voices.data)} layout={layout} refetch={refetch} />;
    return <OpsFrame page="npcs" layout={layout}>{content}</OpsFrame>;
}
