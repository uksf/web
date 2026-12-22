import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NoAoHeroSand, Sand, type SandTone } from '../../src/ui/sand';

function countListeners(host: HTMLElement) {
    const live = new Set<string>();
    const add = host.addEventListener.bind(host);
    const remove = host.removeEventListener.bind(host);
    host.addEventListener = (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => { live.add(type); add(type, listener, options); };
    host.removeEventListener = (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => { live.delete(type); remove(type, listener, options); };
    return live;
}

function mountSand(tone: SandTone | null, noAo: boolean) {
    const host = document.createElement('div');
    host.setAttribute('data-px-host', '');
    host.style.cssText = 'position:fixed;left:0;top:0;width:880px;height:764px;z-index:1000;background:#100e0b';
    document.body.append(host);
    const mount = document.createElement('div');
    mount.style.cssText = 'position:absolute;inset:0';
    host.append(mount);
    const live = countListeners(host);
    const root = createRoot(mount);
    flushSync(() => root.render(noAo && tone ? <NoAoHeroSand tone={tone} phone={false} className="harness-sand" /> : <Sand name="home" tone={tone ?? undefined} className="harness-sand" />));
    return {
        listeners: () => [...live].sort(),
        unmount: () => { flushSync(() => root.unmount()); host.remove(); }
    };
}

declare global {
    interface Window { mountSand: typeof mountSand; sandHarness?: ReturnType<typeof mountSand> }
}

window.mountSand = mountSand;
