import { useRunning } from '../../../ui/use-running';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../../ui/confirm-dialog';
import { useCore } from '../../core-context';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, QueryView } from '../../states';
import { useCall, type Call } from './call';
import { ModpackFrame, useAccess } from './frame';
import { InstallDialog, type InstallRequest } from './install-dialog';
import { InterventionDialog, type Resolution } from './intervention-dialog';
import { useWorkshop, workshopPath } from './workshop-data';
import { canDelete, canUninstall, groupMods, hasError, hasFilesToSelect, interventionLabel, interventionRequired, neverReleased, updateAvailable, type WorkshopMod } from './workshop-model';
import { PhoneRow, Row, type Action } from './workshop-rows';

type Confirm = { kind: 'Uninstall' | 'Delete'; mod: WorkshopMod };

export function WorkshopPage() {
    const phone = usePhone();
    const { admin } = useAccess();
    const { messages } = useCore();
    const [params, setParams] = useSearchParams();
    const filter = params.get('filter') ?? '';
    const { query, dates, mods, datesFailed, reloadMod, markUpdating } = useWorkshop();
    const call = useCall();
    const { track, running, any } = useRunning();
    const send = (key: string, request: Call) => track(key, call.mutateAsync(request));
    const [installing, setInstalling] = useState<number | null>(null);
    const installForms = useRef(0);
    const [resolving, setResolving] = useState<WorkshopMod | null>(null);
    const [confirm, setConfirm] = useState<Confirm | null>(null);
    const fail = (error: { error: string }) => messages.failed(error.error);
    const post = (mod: WorkshopMod, action: string) => void send(`${mod.id}:${action}`, { method: 'POST', path: `${workshopPath}/${mod.steamId}/${action}`, body: {} }).catch(fail);
    const setFilter = (value: string) =>
        setParams(
            (current) => {
                if (value) current.set('filter', value);
                else current.delete('filter');
                return current;
            },
            { replace: true }
        );
    const install = (form: number, request: InstallRequest) =>
        void send(`install:${form}`, { method: 'POST', path: workshopPath, body: request })
            .catch(fail)
            .finally(() => setInstalling((current) => (current === form ? null : current)));
    const resolve = (mod: WorkshopMod, resolution: Resolution) =>
        void send(`${mod.id}:resolve`, { method: 'POST', path: `${workshopPath}/${mod.steamId}/resolve`, body: resolution })
            .catch(fail)
            .finally(() => setResolving((current) => (current?.id === mod.id ? null : current)));
    const update = (mod: WorkshopMod) => {
        markUpdating(mod);
        void send(`${mod.id}:update`, { method: 'POST', path: `${workshopPath}/${mod.steamId}/update`, body: {} }).catch((error) => {
            void reloadMod(mod.id);
            fail(error);
        });
    };
    const remove = ({ kind, mod }: Confirm) => {
        setConfirm(null);
        if (kind === 'Delete' && canDelete(mod)) void send(`${mod.id}:delete`, { method: 'DELETE', path: `${workshopPath}/${mod.steamId}` }).catch(fail);
        else post(mod, 'uninstall');
    };
    const busyWith = (mod: WorkshopMod) => any(`${mod.id}:`);
    const spins = (mod: WorkshopMod, key: string) => running(`${mod.id}:${key}`) && !(key === 'resolve' && resolving?.id === mod.id);
    const actionsFor = (mod: WorkshopMod): Action[] => listActions(mod).map((action) => ({ ...action, spin: spins(mod, action.key) }));
    const listActions = (mod: WorkshopMod): Action[] => {
        const errorActions: Action[] = hasError(mod)
            ? [
                  { key: 'error', label: 'View error', icon: 'error_outline', text: true, run: () => messages.failed(mod.errorMessage || 'Unknown error') },
                  ...(admin ? [{ key: 'retry', label: 'Retry', icon: 'refresh', text: true, run: () => post(mod, 'retry') }] : [])
              ]
            : [];
        if (!admin) return errorActions;
        return [
            ...errorActions,
            ...(interventionRequired(mod)
                ? [{ key: 'resolve', label: interventionLabel(mod), short: hasFilesToSelect(mod) ? 'Select files' : undefined, icon: 'checklist', tone: 'gold' as const, run: () => setResolving(mod) }]
                : []),
            ...(updateAvailable(mod) || running(`${mod.id}:update`) ? [{ key: 'update', label: 'Update', icon: 'keyboard_double_arrow_up', tone: 'gold' as const, run: () => update(mod) }] : []),
            ...(canUninstall(mod)
                ? [
                      neverReleased(mod)
                          ? { key: 'uninstall', label: 'Delete', icon: 'delete_outline', tone: 'del' as const, run: () => setConfirm({ kind: 'Delete', mod }) }
                          : { key: 'uninstall', label: 'Uninstall', icon: 'eject', run: () => setConfirm({ kind: 'Uninstall', mod }) }
                  ]
                : []),
            ...(canDelete(mod) ? [{ key: 'delete', label: 'Delete', icon: 'delete_outline', tone: 'del' as const, run: () => setConfirm({ kind: 'Delete', mod }) }] : [])
        ];
    };
    const sections = groupMods(mods ?? [], filter).filter((section) => section.mods.length);
    const search = (
        <div className="inp2">
            <i className="mi">search</i>
            <input aria-label="Search mods" placeholder="Search mods" value={filter} onChange={(event) => setFilter(event.target.value)} />
        </div>
    );
    const installButton = admin ? (
        <button type="button" className="gd" onClick={() => setInstalling(++installForms.current)}>
            <i className="mi">add</i>
            {phone ? 'Install' : 'Install mod'}
        </button>
    ) : null;
    const datesAlert = dates.isError ? <PageFailed title="Steam update dates did not load" detail={dates.error?.error} onRetry={() => dates.refetch()} /> : null;
    const list = (body: ReactNode) =>
        phone ? (
            <>
                <div className="ptool">
                    {search}
                    {installButton}
                </div>
                {datesAlert}
                {body}
            </>
        ) : (
            <div className="p1body">
                <div className="mtb">
                    {search}
                    <span className="f" />
                    {installButton}
                </div>
                {datesAlert}
                {body}
            </div>
        );
    return (
        <ModpackFrame>
            <QueryView query={query} failed="Workshop mods did not load">
                {() =>
                    list(
                        sections.length ? (
                            sections.map((section) => (
                                <section className="mws" key={section.key} aria-label={section.label}>
                                    <div className="mwh" style={{ '--k': section.colour } as CSSProperties}>
                                        <i />
                                        {section.label}
                                        <small>{section.mods.length}</small>
                                    </div>
                                    <div className="pn mwp list-rows">
                                        {section.mods.map((mod) =>
                                            phone ? (
                                                <PhoneRow key={mod.id} mod={mod} section={section.key} actions={actionsFor(mod)} busy={busyWith(mod)} datesFailed={datesFailed} />
                                            ) : (
                                                <Row key={mod.id} mod={mod} section={section.key} actions={actionsFor(mod)} busy={busyWith(mod)} datesFailed={datesFailed} />
                                            )
                                        )}
                                    </div>
                                </section>
                            ))
                        ) : (
                            <div className="pn mhint" data-state="empty">
                                <i className="mi">extension</i>
                                <b>{filter ? 'No mods match your search' : 'No Workshop mods installed'}</b>
                            </div>
                        )
                    )
                }
            </QueryView>
            {installing ? (
                <InstallDialog key={installing} pending={any('install:')} spin={running(`install:${installing}`)} onClose={() => setInstalling(null)} onInstall={(request) => install(installing, request)} />
            ) : null}
            {resolving ? <InterventionDialog mod={resolving} pending={running(`${resolving.id}:resolve`)} onClose={() => setResolving(null)} onResolve={(resolution) => resolve(resolving, resolution)} /> : null}
            {confirm ? (
                <div className="dialogs">
                    <ConfirmDialog
                        title={`${confirm.kind} ${confirm.mod.name}?`}
                        body={confirm.kind === 'Delete' ? `${confirm.mod.name} will be removed from the Workshop list` : `${confirm.mod.name} will be removed from the next release`}
                        confirmLabel={confirm.kind}
                        destructive
                        scrim
                        interactive
                        onCancel={() => setConfirm(null)}
                        onConfirm={() => remove(confirm)}
                    />
                </div>
            ) : null}
        </ModpackFrame>
    );
}
