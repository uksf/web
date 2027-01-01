import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type Quill from 'quill';
import './rich-text-link.css';

export type LinkEditor = Pick<Quill, 'getSelection' | 'insertText' | 'formatText' | 'setSelection'>;

const hasScheme = /^(mailto:|tel:|sms:|[a-z][a-z0-9+.-]*:(?!\d)|[/#])/i;
const fullAddress = (text: string) => hasScheme.test(text) ? text : `https://${text}`;

export function applyLink(editor: LinkEditor, href: string | false) {
    const range = editor.getSelection(true);
    if (!range) return;
    if (range.length) { editor.formatText(range.index, range.length, 'link', href, 'user'); return; }
    if (!href) return;
    editor.insertText(range.index, href, 'link', href, 'user');
    editor.setSelection(range.index + href.length, 0, 'user');
}

export function applyImage(editor: Pick<Quill, 'getSelection' | 'updateContents' | 'setSelection'>, source: string | false) {
    const range = editor.getSelection(true);
    if (!range || !source) return;
    const before = range.index ? [{ retain: range.index }] : [];
    const replaced = range.length ? [{ delete: range.length }] : [];
    editor.updateContents([...before, { insert: { image: source } }, ...replaced], 'user');
    editor.setSelection(range.index + 1, 0, 'user');
}

function editorBeside(button: HTMLElement) {
    for (let scope = button.parentElement; scope; scope = scope.parentElement) {
        const editor = scope.querySelector<HTMLElement>('.ql-editor');
        if (editor) return editor;
    }
    return null;
}

function rangeBetween(first: Node, last: Node) {
    const range = document.createRange();
    range.setStartAfter(first);
    range.setEndBefore(last);
    return range;
}

const isEmpty = (range: Range) => range.toString() === '' && !range.cloneContents().querySelector('img, iframe, br');

function wholeLink(link: HTMLAnchorElement) {
    let line: Element = link;
    while (line.parentElement && getComputedStyle(line).display.startsWith('inline')) line = line.parentElement;
    const links = [...line.querySelectorAll('a')];
    const continues = (left: number) => left >= 0 && left + 1 < links.length
        && links[left].getAttribute('href') === links[left + 1].getAttribute('href') && isEmpty(rangeBetween(links[left], links[left + 1]));
    let first = links.indexOf(link);
    let last = first;
    while (continues(first - 1)) first--;
    while (continues(last)) last++;
    const range = document.createRange();
    range.setStart(links[first], 0);
    range.setEnd(links[last], links[last].childNodes.length);
    return range;
}

function covers(selected: Range, link: HTMLAnchorElement) {
    const overlap = document.createRange();
    overlap.selectNodeContents(link);
    if (selected.compareBoundaryPoints(Range.START_TO_START, overlap) > 0) overlap.setStart(selected.startContainer, selected.startOffset);
    if (selected.compareBoundaryPoints(Range.END_TO_END, overlap) < 0) overlap.setEnd(selected.endContainer, selected.endOffset);
    return !isEmpty(overlap);
}

function linkAtSelection(editor: HTMLElement | null) {
    const selection = getSelection();
    if (!editor || !selection?.rangeCount) return null;
    const selected = selection.getRangeAt(0);
    const links = [...editor.querySelectorAll('a')];
    const link = links.find(item => selected.collapsed ? item.contains(selected.startContainer) : covers(selected, item));
    return link ? { address: link.getAttribute('href') ?? '', range: selected.collapsed ? wholeLink(link) : null } : null;
}

function selectInEditor(editor: HTMLElement, range: Range) {
    editor.focus({ preventScroll: true });
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
}

const kinds = {
    link: { label: 'Link', field: 'Link address', add: 'Add link' },
    image: { label: 'Image', field: 'Image address', add: 'Add image' },
};
const boxWidth = 320;
const boxHeight = 110;

export function AddressButton({ kind, onApply }: { kind: keyof typeof kinds; onApply: (address: string | false) => void }) {
    const button = useRef<HTMLButtonElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const [draft, setDraft] = useState<{ address: string; existing: boolean; range: Range | null; left: number; top: number } | null>(null);
    const open = draft !== null;
    const { label, field, add } = kinds[kind];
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
        const link = kind === 'link' ? linkAtSelection(editorBeside(button.current)) : null;
        const below = place.bottom + 6;
        setDraft({ address: link?.address ?? '', existing: link !== null, range: link?.range ?? null, left: Math.max(16, Math.min(place.left, innerWidth - boxWidth - 16)), top: below + boxHeight <= innerHeight ? below : place.top - 6 - boxHeight });
    };
    const apply = (address: string | false) => {
        const editor = button.current ? editorBeside(button.current) : null;
        if (editor && draft?.range) selectInEditor(editor, draft.range);
        setDraft(null);
        onApply(address);
        if (draft?.range) getSelection()?.collapseToEnd();
    };
    const save = () => {
        const address = draft?.address.trim();
        if (address) apply(kind === 'link' ? fullAddress(address) : address);
    };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); setDraft(null); button.current?.focus(); }
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) { event.preventDefault(); save(); }
    };
    return <><button ref={button} type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onMouseDown={event => event.preventDefault()} onClick={toggle}><i className="mi" aria-hidden="true">{kind}</i></button>
        {draft ? createPortal(<div ref={box} className="link-box" role="dialog" aria-label={label} style={{ left: draft.left, top: draft.top, width: boxWidth }} onKeyDown={onKeyDown}>
            <input type="text" inputMode="url" aria-label={field} placeholder="https://" autoComplete="off" value={draft.address} onChange={event => setDraft({ ...draft, address: event.target.value })} />
            <div className="acts">
                {draft.existing ? <button type="button" className="rm" onClick={() => apply(false)}>Remove link</button> : null}
                <button type="button" className="ok" disabled={!draft.address.trim()} onClick={save}>{draft.existing ? 'Save link' : add}</button>
            </div>
        </div>, document.body) : null}</>;
}
