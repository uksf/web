import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCore } from '../../core-context';
import { OpsLayout } from './ops-layout';

export const aarOrigin = 'https://aar.uk-sf.co.uk';

export function aarSource(session: string | null, returnUrl: string): string {
    const params = new URLSearchParams({ embed: '1' });
    if (session) params.set('session', session);
    params.set('embedReturn', returnUrl);
    return `${aarOrigin}/?${params.toString()}`;
}

function useEmbedAuth() {
    const { api } = useCore();
    useEffect(() => {
        let token: string | null = null;
        let frame: Window | null = null;
        let live = true;
        const push = () => { if (token && frame) frame.postMessage({ type: 'ocap-embed-auth', token }, aarOrigin); };
        const listen = (event: MessageEvent) => {
            if (event.origin !== aarOrigin || (event.data as { type?: unknown } | null)?.type !== 'ocap-embed-ready') return;
            frame = event.source as Window;
            push();
        };
        window.addEventListener('message', listen);
        api.request<{ token: string }>('GET', '/ocap/embed-token').then(response => { if (live) { token = response.token; push(); } }, () => { token = null; });
        return () => { live = false; window.removeEventListener('message', listen); };
    }, [api]);
}

export function AarPage() {
    const [params] = useSearchParams();
    const session = params.get('session');
    const src = useMemo(() => aarSource(session, window.location.href), [session]);
    useEmbedAuth();
    return <OpsLayout tab="AAR" family="opm" variant="m1">
        <div className="p1body aarw"><iframe className="aar" title="OCAP after-action replays" src={src} /></div>
    </OpsLayout>;
}
