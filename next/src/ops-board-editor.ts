import './ui/rich-text-editor';
import { mountOpsEditor } from './ui/rich-text-ops';
import './ui/ops-shell.css';
import './ui/ops-missions-campaign.css';
import './ui/ops-missions-list.css';
import './ui/ops-missions-phone.css';
import './ui/ops-missions-scroll.css';

const mount = (host: HTMLElement) => {
    if (host.dataset.ready) return;
    const raw = host.dataset.delta;
    void mountOpsEditor(host, raw ? JSON.parse(raw) : undefined, host.dataset.prose === 'true', host.dataset.placeholder, () => {}, () => false);
};

const hosts = () => document.querySelectorAll<HTMLElement>('[data-rich-text]:not([data-ready])');
hosts().forEach(mount);
if (document.querySelector('[data-rich-text]')) {
    const observer = new MutationObserver(() => hosts().forEach(mount));
    observer.observe(document.body, { childList: true, subtree: true });
}
