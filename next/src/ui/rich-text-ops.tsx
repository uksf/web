import { useEffect, useRef, useState } from 'react';
import type { Op } from 'quill';
import { AddressButton, applyLink, type LinkEditor } from './rich-text-link';
import { loadEditor } from './load-editor';
import { Select, type SelectOption } from './select';

export type RichText = { ops: Op[] };

type Editor = LinkEditor & {
    root: HTMLElement;
    history: { clear: () => void };
    on: (event: string, handler: () => void) => void;
    off: (event: string) => void;
    removeFormat: (index: number, length: number, source: string) => void;
    getFormat: () => Record<string, unknown>;
    format: (name: string, value: unknown, source: string) => void;
    getContents: () => { ops: Op[] };
    setContents: (value: unknown, source: string) => void;
};

const styles: SelectOption[] = [
    { value: 'normal', label: 'Normal text' },
    { value: '3', label: 'Heading' },
    { value: '5', label: 'Subheading' },
];

const moreFormats: SelectOption[] = [
    { value: 'underline', label: 'Underline' },
    { value: 'strike', label: 'Strikethrough' },
    { value: 'blockquote', label: 'Quote' },
    { value: 'clear', label: 'Clear formatting' },
];

const groups: [string, string, unknown][][] = [
    [['format_bold', 'bold', true], ['format_italic', 'italic', true]],
    [['format_list_bulleted', 'list', 'bullet'], ['format_list_numbered', 'list', 'ordered']],
];

export function plainRichText(text: string): RichText {
    return { ops: [{ insert: text }, { insert: '\n' }] };
}

export function caretDelta(): RichText {
    return { ops: [{ insert: { caret: true } }, { insert: '\n' }] };
}

export function intelBlankDelta(mission: string): RichText {
    return {
        ops: [
            { insert: `Write the intel for ${mission}`, attributes: { color: '#6f6858' } },
            { insert: '\n' },
            ...Array.from({ length: 12 }, () => ({ insert: '\n' })),
        ],
    };
}

type BlotBase = (abstract new (...args: never[]) => object) & { create(value?: unknown): HTMLElement };

function registerOpsBlots(Quill: { import: (path: string) => unknown; register: (blot: unknown, overwrite?: boolean) => void }) {
    const BlockEmbed = Quill.import('blots/block/embed') as BlotBase;
    const Embed = Quill.import('blots/embed') as BlotBase;
    const Inline = Quill.import('blots/inline') as BlotBase;
    const table = class extends BlockEmbed {
        static blotName = 'ops-table';
        static tagName = 'TABLE';
        static create(value: string[][]) {
            const node = super.create() as HTMLTableElement;
            value.forEach((row, index) => {
                const tr = node.insertRow();
                row.forEach(cell => {
                    const item = document.createElement(index === 0 ? 'th' : 'td');
                    item.textContent = cell;
                    tr.append(item);
                });
            });
            return node;
        }
        static value(node: HTMLTableElement) {
            return [...node.rows].map(row => [...row.cells].map(cell => cell.textContent ?? ''));
        }
    };
    const map = class extends BlockEmbed {
        static blotName = 'wmap';
        static tagName = 'DIV';
        static className = 'wmap';
        static create(value: string) {
            const node = super.create() as HTMLElement;
            node.textContent = value;
            return node;
        }
        static value(node: HTMLElement) { return node.textContent ?? ''; }
    };
    const caret = class extends Embed {
        static blotName = 'caret';
        static tagName = 'SPAN';
        static className = 'cur';
        static value() { return true; }
    };
    const mark = (name: string, className: string) => class extends Inline {
        static blotName = name;
        static tagName = 'SPAN';
        static className = className;
        static formats() {
            return true;
        }
    };
    for (const blot of [table, map, caret, mark('hl', 'hl'), mark('cor', 'cor'), mark('cbl', 'cbl')]) Quill.register(blot, true);
}

export async function mountOpsEditor(host: HTMLElement, value: RichText | undefined, prose: boolean, placeholder: string | undefined, onChange: (value: RichText) => void, cancelled: () => boolean) {
    const loaded = await loadEditor(() => cancelled() ? null : host);
    if (!loaded || cancelled()) return;
    const { Quill } = loaded;
    registerOpsBlots(Quill as unknown as { import: (path: string) => unknown; register: (blot: unknown, overwrite?: boolean) => void });
    const editor = new Quill(host, { placeholder, modules: { toolbar: false } }) as unknown as Editor;
    (host as HTMLElement & { quill?: Editor }).quill = editor;
    editor.root.classList.toggle('wd', prose);
    editor.root.setAttribute('aria-label', host.dataset.label ?? '');
    editor.root.setAttribute('role', 'textbox');
    editor.root.setAttribute('aria-multiline', 'true');
    if (value?.ops?.length) editor.setContents(value, 'silent');
    editor.history.clear();
    editor.on('text-change', () => onChange({ ops: editor.getContents().ops }));
    host.dataset.ready = 'true';
    return editor;
}

export type OpsEditorProps = { label: string; value?: RichText; placeholder?: string; prose?: boolean; onChange?: (value: RichText) => void };

export function OpsRichTextEditor({ label, value, placeholder, prose, onChange }: OpsEditorProps) {
    const host = useRef<HTMLDivElement>(null);
    const quill = useRef<Editor | undefined>(undefined);
    const change = useRef(onChange);
    const initial = useRef(value);
    const [formats, setFormats] = useState<Record<string, unknown>>({ bold: true });
    const [style, setStyle] = useState('normal');
    const [full, setFull] = useState(false);
    change.current = onChange;
    useEffect(() => {
        const node = host.current;
        if (!node) return;
        let dead = false;
        void mountOpsEditor(node, initial.current, Boolean(prose), placeholder, next => change.current?.(next), () => dead).then(editor => {
            if (dead || !editor) return;
            quill.current = editor;
            editor.on('editor-change', () => {
                const current = editor.getSelection() ? editor.getFormat() : undefined;
                setFormats(current ?? { bold: true });
                if (current) setStyle(styles.find(item => item.value === String(current.header))?.value ?? 'normal');
            });
        });
        return () => { dead = true; };
    }, [placeholder, prose]);
    const keep = (event: { preventDefault: () => void }) => event.preventDefault();
    const toggle = (format: string, on: unknown) => {
        const editor = quill.current;
        if (!editor) return;
        editor.format(format, editor.getFormat()[format] === on ? false : on, 'user');
    };
    const applyStyle = (next: string) => setTimeout(() => quill.current?.format('header', next === 'normal' ? false : Number(next), 'user'));
    const applyMore = (format: string) => setTimeout(() => {
        if (format !== 'clear') { toggle(format, true); return; }
        const range = quill.current?.getSelection(true);
        if (range) quill.current?.removeFormat(range.index, range.length, 'user');
    });
    return <div className={full ? 'dx eon full' : 'dx eon'} onKeyDown={event => { if (full && event.key === 'Escape' && !event.defaultPrevented) setFull(false); }}>
        <div className="tb" role="toolbar" aria-label={`${label} formatting`}>
            <Select label="Text style" className="sty" value={style} options={styles} onChange={applyStyle}>{styles.find(item => item.value === style)?.label}<span className="f" /><i className="mi">arrow_drop_down</i></Select>
            {groups.map(group => [group.map(([icon, format, on]) => <button key={icon} type="button" className={formats[format] === on ? 'mi on' : 'mi'} aria-label={icon.replace('format_', '').replace('_', ' ')} aria-pressed={formats[format] === on} onMouseDown={keep} onClick={() => toggle(format, on)}>{icon}</button>), <span className="sp" key={`${group[0][0]}-sp`} />])}
            <AddressButton kind="link" onApply={href => { if (quill.current) applyLink(quill.current, href); }} />
            <span className="sp" />
            <Select label="More formatting" className="mi" value="unset" options={moreFormats} onChange={applyMore}>more_horiz</Select>
            <span className="end"><button type="button" className="mi" aria-label={full ? 'Close full editor' : 'Open full editor'} onMouseDown={keep} onClick={() => { setFull(!full); quill.current?.getSelection(true); }}>{full ? 'close_fullscreen' : 'open_in_full'}</button></span>
        </div>
        <div className={value?.ops?.length ? 'ar ql-container' : 'ar ql-container empty'} data-rich-text data-label={label} data-prose={prose ? 'true' : undefined} data-placeholder={placeholder} data-delta={value ? JSON.stringify(value) : undefined} ref={host} />
    </div>;
}
