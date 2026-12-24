import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { Button } from '../../ui/button';
import { useCore } from '../core-context';
import { isApiError } from '../query';
import { readFeedbackErrors } from './feedback-errors';
import { freezePage, trapFocus } from './feedback-freeze';
import { FeedbackPins } from './feedback-pins';
import { clipText, safeRoute } from './feedback-redact';
import { blobBase64, captureViewport } from './feedback-shot';
import type { CapturePin } from './feedback-locator';
import './feedback-capture.css';

type Mode = 'select' | 'draw';
type Status = 'editing' | 'saving' | 'error' | 'saved';
type Shot = { image: Blob; route: string; viewport: { width: number; height: number; devicePixelRatio: number } };

const pinsMax = 20;

function reasonOf(error: unknown): string {
    const reason = isApiError(error) ? error.error : error instanceof Error ? error.message : '';
    return clipText(reason || 'no reason was given', 300);
}

async function pageShot(): Promise<Shot> {
    const route = safeRoute(window.location.href);
    const viewport = { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: Math.min(8, Math.max(0.5, window.devicePixelRatio || 1)) };
    return { image: await captureViewport(), route, viewport };
}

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
    const { api, messages } = useCore();
    const { pathname, search } = useLocation();
    const page = `${pathname}${search}`;
    const openedOn = useRef(page);
    const pageChanged = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const [pins, setPins] = useState<CapturePin[]>([]);
    const [mode, setMode] = useState<Mode>('select');
    const [activeId, setActiveId] = useState<string | null>(null);
    const [status, setStatus] = useState<Status>('editing');
    const [reason, setReason] = useState('');
    const [version, setVersion] = useState('');
    const [versionReady, setVersionReady] = useState(false);
    const canSubmit = pins.some(pin => pin.comment.trim() !== '') && status !== 'saving' && status !== 'saved';

    const close = useRef(onClose);
    close.current = onClose;
    const shot = useRef<Promise<Shot> | null>(null);
    const lifetime = useRef(new AbortController());

    function takeShot() {
        const taken = pageShot();
        shot.current = taken;
        taken.catch(() => { shot.current = null; });
        return taken;
    }

    useEffect(() => {
        const node = root.current;
        if (node === null) return;
        const release = freezePage(node, () => close.current());
        void takeShot();
        node.focus();
        const life = new AbortController();
        lifetime.current = life;
        return () => {
            life.abort();
            release();
            if (pageChanged.current) messages.attention('The page changed, so the feedback capture was closed');
        };
    }, [messages]);

    useEffect(() => {
        if (page === openedOn.current) return;
        pageChanged.current = status !== 'saved';
        close.current();
    }, [page, status]);

    useEffect(() => {
        let live = true;
        api.request<string | number>('GET', '/version', undefined, { handleForbidden: false })
            .then(value => { if (live) setVersion(clipText(String(value), 80)); })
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
        if (pins.length >= pinsMax) return;
        const pin = { ...draft, id: crypto.randomUUID(), n: pins.length + 1, comment: '' };
        setPins(current => [...current, pin]);
        setActiveId(pin.id);
    }

    async function submit() {
        if (!canSubmit) return;
        const { signal } = lifetime.current;
        setStatus('saving');
        try {
            const { image, route, viewport } = await (shot.current ?? takeShot());
            const screenshotBase64 = await blobBase64(image);
            signal.throwIfAborted();
            const errors = readFeedbackErrors();
            await api.request('POST', '/feedback-captures', {
                route,
                viewport,
                appVersion: version,
                pins: pins.map(pinBody),
                apiErrors: errors.apiErrors,
                consoleErrors: errors.consoleErrors,
                contentType: 'image/jpeg',
                screenshotBase64
            }, { handleForbidden: false, signal });
            setStatus('saved');
        } catch (error) {
            if (signal.aborted) return;
            setReason(reasonOf(error));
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
                        {pins.length >= pinsMax ? <p>{`A capture holds at most ${pinsMax} pins`}</p> : null}
                        <div className="feedback-modes">
                            <span data-mode={mode === 'select' ? 'on' : 'off'}><Button type="button" variant={mode === 'select' ? 'primary' : 'quiet'} onClick={() => setMode('select')}>Select element</Button></span>
                            <span data-mode={mode === 'draw' ? 'on' : 'off'}><Button type="button" variant={mode === 'draw' ? 'primary' : 'quiet'} onClick={() => setMode('draw')}>Draw area</Button></span>
                        </div>
                        <div className="feedback-actions">
                            <Button type="button" variant="quiet" onClick={onClose}>Cancel</Button>
                            <Button type="button" disabled={!canSubmit} onClick={() => void submit()}>Submit feedback</Button>
                        </div>
                        {status === 'error' ? <div className="feedback-alert" role="alert"><span>{`Could not queue this capture: ${reason}`}</span><Button type="button" onClick={() => void submit()}>Retry</Button></div> : null}
                    </aside>
                </>
            )}
        </div>,
        document.body
    );
}
