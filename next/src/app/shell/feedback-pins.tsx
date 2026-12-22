import { useState } from 'react';
import { boxOf, locatorOf, pageBoxOf, targetUnder, type Box, type CaptureLocator, type CapturePin } from './feedback-locator';

type Draft = { kind: 'element' | 'area'; viewportBox: Box; pageBox: Box; locator: CaptureLocator | null };

function uiTarget(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest('[data-capture-ui]') !== null;
}

export function FeedbackPins({
    pins, mode, activeId, onAdd, onComment, onActive
}: {
    pins: CapturePin[];
    mode: 'select' | 'draw';
    activeId: string | null;
    onAdd: (draft: Draft) => void;
    onComment: (id: string, comment: string) => void;
    onActive: (id: string | null) => void;
}) {
    const [hover, setHover] = useState<Box | null>(null);
    const [draw, setDraw] = useState<{ x: number; y: number; box: Box } | null>(null);

    function move(event: React.PointerEvent<HTMLDivElement>) {
        if (uiTarget(event.target)) {
            setHover(null);
            return;
        }
        if (mode === 'draw' && draw !== null) {
            const width = event.clientX - draw.x;
            const height = event.clientY - draw.y;
            setDraw({
                ...draw,
                box: {
                    x: width < 0 ? event.clientX : draw.x,
                    y: height < 0 ? event.clientY : draw.y,
                    width: Math.abs(width),
                    height: Math.abs(height)
                }
            });
            return;
        }
        if (mode !== 'select') return;
        const node = targetUnder(event.clientX, event.clientY, event.currentTarget);
        setHover(node === null ? null : boxOf(node.getBoundingClientRect()));
    }

    function down(event: React.PointerEvent<HTMLDivElement>) {
        if (uiTarget(event.target) || mode !== 'draw') return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraw({ x: event.clientX, y: event.clientY, box: { x: event.clientX, y: event.clientY, width: 0, height: 0 } });
    }

    function up() {
        if (draw === null) return;
        const box = draw.box;
        setDraw(null);
        if (box.width < 8 || box.height < 8) return;
        onAdd({ kind: 'area', viewportBox: box, pageBox: { ...box, x: box.x + window.scrollX, y: box.y + window.scrollY }, locator: null });
    }

    function select(event: React.MouseEvent<HTMLDivElement>) {
        if (mode !== 'select' || uiTarget(event.target)) return;
        const node = targetUnder(event.clientX, event.clientY, event.currentTarget);
        if (node === null) return;
        const rect = node.getBoundingClientRect();
        onAdd({ kind: 'element', viewportBox: boxOf(rect), pageBox: pageBoxOf(rect), locator: locatorOf(node) });
        setHover(null);
    }

    return (
        <div className="feedback-stage" data-feedback-capture="" onPointerMove={move} onPointerLeave={() => setHover(null)} onPointerDown={down} onPointerUp={up} onPointerCancel={() => setDraw(null)} onClick={select}>
            {mode === 'select' && hover !== null ? <span className="feedback-outline" data-testid="feedback-outline" style={{ left: hover.x, top: hover.y, width: hover.width, height: hover.height }} /> : null}
            {draw !== null ? <span className="feedback-area" data-testid="feedback-area" style={{ left: draw.box.x, top: draw.box.y, width: draw.box.width, height: draw.box.height }} /> : null}
            {pins.map(pin => (
                <span key={pin.id}>
                    {pin.kind === 'area' ? <span className="feedback-area" data-testid="feedback-area" style={{ left: pin.viewportBox.x, top: pin.viewportBox.y, width: pin.viewportBox.width, height: pin.viewportBox.height }} /> : null}
                    <button type="button" className="feedback-pin" data-capture-ui="" style={{ left: pin.viewportBox.x, top: pin.viewportBox.y }} aria-label={`Comment ${pin.n}`} onClick={() => onActive(pin.id)}>{pin.n}</button>
                    {pin.id === activeId || pin.comment.trim() !== '' ? (
                        <form className="feedback-note" data-capture-ui="" style={{ left: Math.min(pin.viewportBox.x + 16, window.innerWidth - 236), top: Math.min(pin.viewportBox.y, window.innerHeight - 140) }} onSubmit={event => event.preventDefault()}>
                            <label className="ui-field">
                                <span>{`Comment ${pin.n}`}</span>
                                <textarea maxLength={2000} aria-label={`Comment ${pin.n} text`} value={pin.comment} onChange={event => onComment(pin.id, event.target.value)} />
                            </label>
                        </form>
                    ) : null}
                </span>
            ))}
        </div>
    );
}
