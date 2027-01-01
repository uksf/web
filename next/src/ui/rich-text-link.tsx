import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type Quill from 'quill';
import './rich-text-link.css';

export type LinkEditor = Pick<Quill, 'getSelection' | 'getLeaf' | 'getIndex' | 'insertText' | 'formatText' | 'setSelection'>;

const fullAddress = (text: string) => /^([a-z][a-z0-9+.-]*:|[/#])/i.test(text) ? text : `https://${text}`;

export function applyLink(editor: LinkEditor, href: string | false) {
    const range = editor.getSelection(true);
    if (!range) return;
    if (range.length) { editor.formatText(range.index, range.length, 'link', href, 'user'); return; }
    let blot = editor.getLeaf(range.index)[0]?.parent;
    while (blot && blot.domNode.nodeName !== 'A') blot = blot.parent;
    if (blot) { editor.formatText(editor.getIndex(blot), blot.length(), 'link', href, 'user'); return; }
    if (!href) return;
    editor.insertText(range.index, href, 'link', href, 'user');
    editor.setSelection(range.index + href.length, 0, 'user');
}

function linkAtSelection() {
    const selection = getSelection();
    const nodes = [selection?.anchorNode, selection?.focusNode];
    const link = nodes.map(node => (node instanceof Element ? node : node?.parentElement)?.closest('.ql-editor a')).find(Boolean);
    return link?.getAttribute('href') ?? '';
}

const boxWidth = 320;

export function LinkButton({ className = '', onApply }: { className?: string; onApply: (href: string | false) => void }) {
    const button = useRef<HTMLButtonElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const [draft, setDraft] = useState<{ href: string; existing: boolean; left: number; top: number } | null>(null);
    const open = draft !== null;
    useEffect(() => {
        if (!open) return;
        box.current?.querySelector('input')?.select();
        const dismiss = (event: PointerEvent) => {
            if (event.target instanceof Node && !box.current?.contains(event.target) && !button.current?.contains(event.target)) setDraft(null);
        };
        document.addEventListener('pointerdown', dismiss);
        return () => document.removeEventListener('pointerdown', dismiss);
    }, [open]);
    const toggle = () => {
        if (open || !button.current) { setDraft(null); return; }
        const place = button.current.getBoundingClientRect();
        const href = linkAtSelection();
        setDraft({ href, existing: href !== '', left: Math.max(16, Math.min(place.left, innerWidth - boxWidth - 16)), top: place.bottom + 6 });
    };
    const apply = (href: string | false) => { setDraft(null); onApply(href); };
    const save = () => { if (draft?.href.trim()) apply(fullAddress(draft.href.trim())); };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); setDraft(null); button.current?.focus(); }
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) { event.preventDefault(); save(); }
    };
    return <><button ref={button} type="button" className={className} aria-label="Link" aria-haspopup="dialog" aria-expanded={open} onMouseDown={event => event.preventDefault()} onClick={toggle}><i className="mi" aria-hidden="true">link</i></button>
        {draft ? createPortal(<div ref={box} className="link-box" role="dialog" aria-label="Link" style={{ left: draft.left, top: draft.top, width: boxWidth }} onKeyDown={onKeyDown}>
            <input type="text" inputMode="url" aria-label="Link address" placeholder="https://" autoComplete="off" value={draft.href} onChange={event => setDraft({ ...draft, href: event.target.value })} />
            <div className="acts">
                {draft.existing ? <button type="button" className="rm" onClick={() => apply(false)}>Remove link</button> : null}
                <button type="button" className="ok" disabled={!draft.href.trim()} onClick={save}>{draft.existing ? 'Save link' : 'Add link'}</button>
            </div>
        </div>, document.body) : null}</>;
}
