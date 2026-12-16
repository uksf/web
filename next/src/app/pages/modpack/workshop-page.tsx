import { useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { steamPath } from './steam-path';
import { ConfirmDialog } from '../../../ui/confirm-dialog';
import { useCore } from '../../core-context';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, QueryView } from '../../states';
import { useCall } from './call';
import { ModpackFrame, useAccess } from './frame';
import { InstallDialog, type InstallRequest } from './install-dialog';
import { InterventionDialog, type Resolution } from './intervention-dialog';
import { Menu, type MenuItem } from './menu';
import { useWorkshop, workshopPath } from './workshop-data';
import { canDelete, canUninstall, groupMods, hasError, hasFilesToSelect, interventionLabel, interventionRequired, modDetail, neverReleased, steamUrl, updateAvailable, type SectionKey, type WorkshopMod } from './workshop-model';

type Action = { key: string; label: string; short?: string; icon: string; tone?: 'gold' | 'del'; run: () => void };
type Confirm = { kind: 'Uninstall' | 'Delete'; mod: WorkshopMod };

function ModName({ name }: { name: string }) {
    return <>{name.startsWith('@') ? <><span className="at">@</span>{name.slice(1)}</> : name}</>;
}

function SteamLink({ mod }: { mod: WorkshopMod }) {
    return <a className="ibn st" title="Steam Workshop page" aria-label={`Steam Workshop page for ${mod.name}`} href={steamUrl(mod.steamId)} target="_blank" rel="nofollow noreferrer"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={steamPath} /></svg></a>;
}

function infoLinks(mod: WorkshopMod): MenuItem[] {
    return [
        { key: 'steam', label: <>Steam Workshop<b>{mod.steamId}</b></>, icon: 'open_in_new', href: steamUrl(mod.steamId), external: true },
        ...mod.modpackVersionFirstAdded ? [{ key: 'added', label: <>Added with<b>{mod.modpackVersionFirstAdded}</b></>, icon: 'history', href: `/modpack/releases?version=${encodeURIComponent(mod.modpackVersionFirstAdded)}` }] : [],
        ...mod.modpackVersionLastUpdated ? [{ key: 'updated', label: <>Last updated with<b>{mod.modpackVersionLastUpdated}</b></>, icon: 'update', href: `/modpack/releases?version=${encodeURIComponent(mod.modpackVersionLastUpdated)}` }] : []
    ];
}

function unknownStatus(mod: WorkshopMod, section: SectionKey, datesFailed: boolean) {
    return datesFailed && section === 'installed' && mod.status === 'Installed' ? 'unknown' : undefined;
}

function Detail({ mod, section, datesFailed }: { mod: WorkshopMod; section: SectionKey; datesFailed: boolean }) {
    const text = modDetail(mod, section, datesFailed);
    return hasError(mod) ? <span className="er">{text}</span> : <>{text}</>;
}

function Row({ mod, section, actions, datesFailed }: { mod: WorkshopMod; section: SectionKey; actions: Action[]; datesFailed: boolean }) {
    const [info, setInfo] = useState(false);
    return <div className="mwr" data-testid="workshop-mod">
        <b><button type="button" className="mpk-name" aria-expanded={info} onClick={() => setInfo(!info)}><ModName name={mod.name} /></button></b>
        <span data-update-status={unknownStatus(mod, section, datesFailed)}><Detail mod={mod} section={section} datesFailed={datesFailed} /></span>
        <span className="acts">{actions.map(action => action.tone === 'gold' && action.key !== 'update'
            ? <button type="button" className="gd" key={action.key} onClick={action.run}>{action.label}</button>
            : <button type="button" className={`ibn${action.tone ? ` ${action.tone}` : ''}`} title={action.label} aria-label={`${action.label} ${mod.name}`} key={action.key} onClick={action.run}><i className="mi">{action.icon}</i></button>)}</span>
        <SteamLink mod={mod} />
        {info ? <span className="mpk-info">{infoLinks(mod).map(link => <a key={link.key} href={link.href} target={link.external ? '_blank' : undefined} rel={link.external ? 'nofollow noreferrer' : undefined}><i className="mi" aria-hidden="true">{link.icon}</i>{link.label}</a>)}</span> : null}
    </div>;
}

function PhoneRow({ mod, section, actions, datesFailed }: { mod: WorkshopMod; section: SectionKey; actions: Action[]; datesFailed: boolean }) {
    const items: MenuItem[] = [...actions.map(action => ({ key: action.key, label: action.label, icon: action.icon, tone: action.tone === 'del' ? 'del' : undefined, onSelect: action.run })), ...infoLinks(mod)];
    const inline = actions.filter(action => action.label !== 'Uninstall');
    return <div className="pwk" data-testid="workshop-mod">
        <span className="t"><b><ModName name={mod.name} /></b><span className="f" /><Menu className="ib" label={`Actions for ${mod.name}`} trigger={<i className="mi">more_vert</i>} items={items} /></span>
        <small data-update-status={unknownStatus(mod, section, datesFailed)}><Detail mod={mod} section={section} datesFailed={datesFailed} /></small>
        {inline.length ? <span className="acts">{inline.map(action => <button type="button" className={action.tone === 'gold' ? 'gd' : action.tone === 'del' ? 'gb gx' : 'gb'} key={action.key} onClick={action.run}>{action.short ?? action.label}</button>)}</span> : null}
    </div>;
}

export function WorkshopPage() {
    const phone = usePhone();
    const { admin } = useAccess();
    const { messages } = useCore();
    const [params, setParams] = useSearchParams();
    const filter = params.get('filter') ?? '';
    const { query, dates, mods, datesFailed, reloadMod, markUpdating } = useWorkshop();
    const call = useCall();
    const [installing, setInstalling] = useState(false);
    const [resolving, setResolving] = useState<WorkshopMod | null>(null);
    const [confirm, setConfirm] = useState<Confirm | null>(null);
    const fail = (error: { error: string }) => messages.show(error.error);
    const post = (mod: WorkshopMod, action: string) => call.mutate({ method: 'POST', path: `${workshopPath}/${mod.steamId}/${action}`, body: {} }, { onError: fail });
    const setFilter = (value: string) => setParams(current => { if (value) current.set('filter', value); else current.delete('filter'); return current; }, { replace: true });
    const install = (request: InstallRequest) => call.mutate({ method: 'POST', path: workshopPath, body: request }, { onSuccess: () => setInstalling(false), onError: error => { setInstalling(false); fail(error); } });
    const resolve = (mod: WorkshopMod, resolution: Resolution) => call.mutate({ method: 'POST', path: `${workshopPath}/${mod.steamId}/resolve`, body: resolution }, { onSuccess: () => setResolving(null), onError: error => { setResolving(null); fail(error); } });
    const update = (mod: WorkshopMod) => {
        markUpdating(mod);
        call.mutate({ method: 'POST', path: `${workshopPath}/${mod.steamId}/update`, body: {} }, { onError: error => { void reloadMod(mod.id); fail(error); } });
    };
    const remove = ({ kind, mod }: Confirm) => {
        setConfirm(null);
        if (kind === 'Delete' && canDelete(mod)) call.mutate({ method: 'DELETE', path: `${workshopPath}/${mod.steamId}` }, { onError: fail });
        else post(mod, 'uninstall');
    };
    const actionsFor = (mod: WorkshopMod): Action[] => {
        const errorActions: Action[] = hasError(mod) ? [{ key: 'error', label: 'View error', icon: 'error_outline', run: () => messages.show(mod.errorMessage || 'Unknown error') }, ...admin ? [{ key: 'retry', label: 'Retry', icon: 'refresh', run: () => post(mod, 'retry') }] : []] : [];
        if (!admin) return errorActions;
        return [
            ...errorActions,
            ...interventionRequired(mod) ? [{ key: 'resolve', label: interventionLabel(mod), short: hasFilesToSelect(mod) ? 'Select files' : undefined, icon: 'checklist', tone: 'gold' as const, run: () => setResolving(mod) }] : [],
            ...updateAvailable(mod) ? [{ key: 'update', label: 'Update', icon: 'system_update_alt', tone: 'gold' as const, run: () => update(mod) }] : [],
            ...canUninstall(mod) ? [neverReleased(mod) ? { key: 'uninstall', label: 'Delete', icon: 'delete_outline', tone: 'del' as const, run: () => setConfirm({ kind: 'Delete', mod }) } : { key: 'uninstall', label: 'Uninstall', icon: 'eject', run: () => setConfirm({ kind: 'Uninstall', mod }) }] : [],
            ...canDelete(mod) ? [{ key: 'delete', label: 'Delete', icon: 'delete_outline', tone: 'del' as const, run: () => setConfirm({ kind: 'Delete', mod }) }] : []
        ];
    };
    const sections = groupMods(mods ?? [], filter).filter(section => section.mods.length);
    const search = <div className="inp2"><i className="mi">search</i><input aria-label="Search mods" placeholder="Search mods" value={filter} onChange={event => setFilter(event.target.value)} /></div>;
    const installButton = admin ? <button type="button" className="gd" onClick={() => setInstalling(true)}><i className="mi">add</i>{phone ? 'Install' : 'Install mod'}</button> : null;
    const datesAlert = dates.isError ? <PageFailed title="Steam update dates did not load" detail={dates.error?.error} onRetry={() => void dates.refetch()} /> : null;
    const list = (body: ReactNode) => phone
        ? <><div className="ptool">{search}{installButton}</div>{datesAlert}{body}</>
        : <div className="p1body"><div className="mtb">{search}<span className="f" />{installButton}</div>{datesAlert}{body}</div>;
    return <ModpackFrame>
        <QueryView query={query} failed="Workshop mods did not load">{() => list(sections.length
            ? sections.map(section => <section className="mws" key={section.key} aria-label={section.label}>
                <div className="mwh" style={{ '--k': section.colour } as CSSProperties}><i />{section.label}<small>{section.mods.length}</small></div>
                <div className="pn mwp list-rows">{section.mods.map(mod => phone
                    ? <PhoneRow key={mod.id} mod={mod} section={section.key} actions={actionsFor(mod)} datesFailed={datesFailed} />
                    : <Row key={mod.id} mod={mod} section={section.key} actions={actionsFor(mod)} datesFailed={datesFailed} />)}</div>
            </section>)
            : <div className="pn mhint" data-state="empty"><i className="mi">extension</i><b>{filter ? 'No mods match your search' : 'No Workshop mods installed'}</b></div>)}
        </QueryView>
        {installing ? <InstallDialog pending={call.isPending} onClose={() => setInstalling(false)} onInstall={install} /> : null}
        {resolving ? <InterventionDialog mod={resolving} pending={call.isPending} onClose={() => setResolving(null)} onResolve={resolution => resolve(resolving, resolution)} /> : null}
        {confirm ? <div className="dialogs"><ConfirmDialog title={`${confirm.kind} ${confirm.mod.name}?`} body={confirm.kind === 'Delete' ? `${confirm.mod.name} will be removed from the Workshop list` : `${confirm.mod.name} will be removed from the next release`} confirmLabel={confirm.kind} destructive scrim interactive onCancel={() => setConfirm(null)} onConfirm={() => remove(confirm)} /></div> : null}
    </ModpackFrame>;
}
