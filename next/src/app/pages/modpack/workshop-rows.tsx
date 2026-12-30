import { BusyButton } from '../../../ui/busy-button';
import { Expand } from '../../../ui/expand';
import { useState } from 'react';
import { steamPath } from './steam-path';
import { Menu, type MenuItem } from './menu';
import { hasError, modDetail, steamUrl, type SectionKey, type WorkshopMod } from './workshop-model';

export type Action = { key: string; label: string; short?: string; icon: string; text?: boolean; tone?: 'gold' | 'del'; spin?: boolean; run: () => void };

function ModName({ name }: { name: string }) {
    return (
        <>
            {name.startsWith('@') ? (
                <>
                    <span className="at">@</span>
                    {name.slice(1)}
                </>
            ) : (
                name
            )}
        </>
    );
}

function SteamLink({ mod }: { mod: WorkshopMod }) {
    return (
        <a className="ibn st icb" title="Steam Workshop page" aria-label={`Steam Workshop page for ${mod.name}`} href={steamUrl(mod.steamId)} target="_blank" rel="nofollow noreferrer">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d={steamPath} />
            </svg>
        </a>
    );
}

function infoLinks(mod: WorkshopMod): MenuItem[] {
    return [
        {
            key: 'steam',
            label: (
                <>
                    Steam Workshop<b>{mod.steamId}</b>
                </>
            ),
            icon: 'open_in_new',
            href: steamUrl(mod.steamId),
            external: true
        },
        ...(mod.modpackVersionFirstAdded
            ? [
                  {
                      key: 'added',
                      label: (
                          <>
                              Added with<b>{mod.modpackVersionFirstAdded}</b>
                          </>
                      ),
                      icon: 'history',
                      href: `/modpack/releases?version=${encodeURIComponent(mod.modpackVersionFirstAdded)}`
                  }
              ]
            : []),
        ...(mod.modpackVersionLastUpdated
            ? [
                  {
                      key: 'updated',
                      label: (
                          <>
                              Last updated with<b>{mod.modpackVersionLastUpdated}</b>
                          </>
                      ),
                      icon: 'keyboard_double_arrow_up',
                      href: `/modpack/releases?version=${encodeURIComponent(mod.modpackVersionLastUpdated)}`
                  }
              ]
            : [])
    ];
}

function unknownStatus(mod: WorkshopMod, section: SectionKey, datesFailed: boolean) {
    return datesFailed && section === 'installed' && mod.status === 'Installed' ? 'unknown' : undefined;
}

function Detail({ mod, section, datesFailed }: { mod: WorkshopMod; section: SectionKey; datesFailed: boolean }) {
    const text = modDetail(mod, section, datesFailed);
    return hasError(mod) ? <span className="er">{text}</span> : <>{text}</>;
}

export function Row({ mod, section, actions, busy, datesFailed }: { mod: WorkshopMod; section: SectionKey; actions: Action[]; busy: boolean; datesFailed: boolean }) {
    const [info, setInfo] = useState(false);
    return (
        <div className="lrow s42 p4 mwr" data-testid="workshop-mod">
            <b>
                <button type="button" className="mpk-name" aria-expanded={info} onClick={() => setInfo(!info)}>
                    <ModName name={mod.name} />
                </button>
            </b>
            <span data-update-status={unknownStatus(mod, section, datesFailed)}>
                <Detail mod={mod} section={section} datesFailed={datesFailed} />
            </span>
            <span className="acts">
                {actions.map((action) =>
                    (action.tone === 'gold' && action.key !== 'update') || action.text ? (
                        <BusyButton busy={busy && action.key !== 'error'} spin={action.spin} type="button" className={action.text ? 'gb' : 'gd'} aria-label={action.text ? `${action.label} ${mod.name}` : undefined} key={action.key} onClick={action.run}>
                            {action.label}
                        </BusyButton>
                    ) : (
                        <BusyButton busy={busy && action.key !== 'error'} spin={action.spin}
                            type="button"
                            className={`ibn${action.tone ? ` ${action.tone}` : ''} icb`}
                            title={action.label}
                            aria-label={`${action.label} ${mod.name}`}
                            key={action.key}
                            onClick={action.run}
                        >
                            <i className="mi">{action.icon}</i>
                        </BusyButton>
                    )
                )}
            </span>
            <SteamLink mod={mod} />
            <Expand open={info} className="mpk-more"><div className="mpk-info">
                    {infoLinks(mod).map((link) => (
                        <a key={link.key} href={link.href} target={link.external ? '_blank' : undefined} rel={link.external ? 'nofollow noreferrer' : undefined}>
                            <i className="mi" aria-hidden="true">
                                {link.icon}
                            </i>
                            {link.label}
                        </a>
                    ))}
            </div></Expand>
        </div>
    );
}

export function PhoneRow({ mod, section, actions, busy, datesFailed }: { mod: WorkshopMod; section: SectionKey; actions: Action[]; busy: boolean; datesFailed: boolean }) {
    const items: MenuItem[] = [
        ...actions.map((action) => ({ key: action.key, label: action.label, icon: action.icon, tone: action.tone === 'del' ? 'del' : undefined, disabled: busy && action.key !== 'error', onSelect: action.run })),
        ...infoLinks(mod)
    ];
    const inline = actions.filter((action) => action.label !== 'Uninstall' || action.spin);
    return (
        <div className="lrow s56 p1 stack pwk" data-testid="workshop-mod">
            <span className="t">
                <b>
                    <ModName name={mod.name} />
                </b>
                <span className="f" />
                <Menu className="ib" label={`Actions for ${mod.name}`} trigger={<i className="mi">more_vert</i>} items={items} />
            </span>
            <small data-update-status={unknownStatus(mod, section, datesFailed)}>
                <Detail mod={mod} section={section} datesFailed={datesFailed} />
            </small>
            {inline.length ? (
                <span className="acts">
                    {inline.map((action) => (
                        <BusyButton busy={busy && action.key !== 'error'} spin={action.spin} type="button" className={action.tone === 'gold' ? 'gd' : action.tone === 'del' ? 'gb gx' : 'gb'} key={action.key} onClick={action.run}>
                            {action.short ?? action.label}
                        </BusyButton>
                    ))}
                </span>
            ) : null}
        </div>
    );
}
