import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { CrestLoader } from '../../src/ui/crest-loader';

export function mountCrest() {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;z-index:1000;background:#1d1a15';
    document.body.append(host);
    const root = createRoot(host);
    flushSync(() => root.render(<CrestLoader />));
    return { unmount: () => { flushSync(() => root.unmount()); host.remove(); } };
}
