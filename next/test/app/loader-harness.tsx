import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ContourLoader } from '../../src/ui/contour-loader';
import { CrestLoader } from '../../src/ui/crest-loader';

const loaders = { crest: CrestLoader, contours: ContourLoader };

export type LoaderName = keyof typeof loaders;

export function mountLoader(name: LoaderName) {
    const Loader = loaders[name];
    const host = document.createElement('div');
    host.id = 'loader-host';
    host.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;z-index:1000;background:#1d1a15;display:grid';
    document.body.append(host);
    const root = createRoot(host);
    flushSync(() => root.render(<Loader className="loader-under-test" />));
    host.querySelector('canvas')!.style.cssText = 'width:100%;height:100%;min-width:0;min-height:0';
    return { unmount: () => { flushSync(() => root.unmount()); host.remove(); } };
}
