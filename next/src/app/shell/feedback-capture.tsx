import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/button';
import { useCore } from '../core-context';
import { readFeedbackErrors } from './feedback-errors';
import { freezePage, trapFocus } from './feedback-freeze';
import { FeedbackPins } from './feedback-pins';
import { safeRoute } from './feedback-redact';
import { blobBase64, captureViewport } from './feedback-shot';
import type { CapturePin } from './feedback-locator';
import './feedback-capture.css';

type Mode = 'select' | 'draw';
type Status = 'editing' | 'saving' | 'error' | 'saved';

function pinBody(pin: CapturePin) {
    const body = {
        n: pin.n,
        kind: pin.kind,
        comment: pin.comment,
        viewportBox: pin.viewportBox,
        pageBox: pin.pageBox,
        locator: pin.locator
    };
    return body;
}

export function FeedbackCapture({ onClose }: { onClose: () => void }) {
    const { api } = useCore();
    const root = useRef<HTMLDivElement>(null);
    const [pins, setPins] = useState<CapturePin[]>([]);
    const [mode, setMode] = useState<Mode>('select');
    const [activeId, setActiveId] = useState<string | null>(null);
    const [status, setStatus] = useState<Status>('editing');
    const [version, setVersion] = useState('');
    const [versionReady, setVersionReady] = useState(false);
    const canSubmit = pins.some(pin => pin.comment.trim() !== '') && status !== 'saving' && status !== 'saved';

    const close = useRef(onClose);
    close.current = onClose;
    const shot = useRef<Promise<Blob> | null>(null);

    function takeShot() {
        const taken = captureViewport();
        shot.current = taken;
        taken.catch(() => { shot.current = null; });
        return taken;
    }

    useEffect(() => {
        const node = root.current;
        if (node === null) return;
        void takeShot();
        const release = freezePage(node, () => close.current());
        node.focus();
        return release;
    }, []);

    useEffect(() => {
        let live = true;
        api.request<string | number>('GET', '/version', undefined, { handleForbidden: false })
            .then(value => { if (live) setVersion(String(value).slice(0, 80)); })
            .catch(() => { if (live) setVersion(''); })
            .finally(() => { if (live) setVersionReady(true); });
        return () => { live = false; };
    }, [api]);

    useEffect(() => {
        if (status !== 'saved') return;
        const timer = window.setTimeout(onClose, 1600);
        return () => window.clearTimeout(timer);
    }, [onClose, status]);

    function add(draft: Omit<CapturePin, 'id' | 'n' | 'comment'>) {
        const pin = { ...draft, id: crypto.randomUUID(), n: pins.length + 1, comment: '' };
        setPins(current => [...current, pin]);
        setActiveId(pin.id);
    }

    async function submit() {
        if (!canSubmit) return;
        setStatus('saving');
        try {
            const screenshotBase64 = await blobBase64(await (shot.current ?? takeShot()));
            const errors = readFeedbackErrors();
            await api.request('POST', '/feedback-captures', {
                route: safeRoute(window.location.href),
                viewport: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio || 1 },
                appVersion: version,
                pins: pins.map(pinBody),
                apiErrors: errors.apiErrors,
                consoleErrors: errors.consoleErrors,
                contentType: 'image/jpeg',
                screenshotBase64
            }, { handleForbidden: false });
            setStatus('saved');
        } catch {
            setStatus('error');
        }
    }

    return createPortal(
        <div ref={root} className="feedback-layer" tabIndex={-1} data-feedback-capture="" role="dialog" aria-modal="true" aria-labelledby="feedback-capture-title" onKeyDown={event => { event.stopPropagation(); trapFocus(root.current ?? event.currentTarget, event); }}>
            {status === 'saved' ? <p className="feedback-status" role="status">Queued for review</p> : (
                <>
                    <FeedbackPins pins={pins} mode={mode} activeId={activeId} onAdd={add} onComment={(id, comment) => setPins(current => current.map(pin => pin.id === id ? { ...pin, comment } : pin))} onActive={setActiveId} />
                    <aside className="feedback-panel" data-capture-ui="" data-testid="feedback-panel" data-ready={versionReady ? 'yes' : 'no'}>
                        <h2 id="feedback-capture-title">Feedback capture</h2>
                        <p>The page is frozen. Pin a comment to an element or a drawn area.</p>
                        <div className="feedback-modes">
                            <span data-mode={mode === 'select' ? 'on' : 'off'}><Button type="button" variant={mode === 'select' ? 'primary' : 'quiet'} onClick={() => setMode('select')}>Select element</Button></span>
                            <span data-mode={mode === 'draw' ? 'on' : 'off'}><Button type="button" variant={mode === 'draw' ? 'primary' : 'quiet'} onClick={() => setMode('draw')}>Draw area</Button></span>
                        </div>
                        <div className="feedback-actions">
                            <Button type="button" variant="quiet" onClick={onClose}>Cancel</Button>
                            <Button type="button" disabled={!canSubmit} onClick={() => void submit()}>Submit feedback</Button>
                        </div>
                        {status === 'error' ? <div className="feedback-alert" role="alert"><span>Could not queue this capture</span><Button type="button" onClick={() => void submit()}>Retry</Button></div> : null}
                    </aside>
                </>
            )}
        </div>,
        document.body
    );
}
