import { useEffect, useRef, type RefObject } from 'react';
import type Quill from 'quill';
import type { Op } from 'quill';
import { loadEditor } from '../../../ui/load-editor';
import { applyImage, applyLink } from '../../../ui/rich-text-link';

type Ops = { ops: Op[] };

const isOp = (value: unknown): value is Op => typeof value === 'object' && value !== null;

export function parseDocument(text: string | null | undefined): Ops {
    if (!text) return { ops: [] };
    try {
        const parsed: unknown = JSON.parse(text);
        if (parsed && typeof parsed === 'object' && 'ops' in parsed && Array.isArray(parsed.ops)) return { ops: parsed.ops.filter(isOp) };
        if (Array.isArray(parsed)) return { ops: parsed.filter(isOp) };
    } catch {
        return { ops: [{ insert: text.endsWith('\n') ? text : `${text}\n` }] };
    }
    return { ops: [] };
}

async function mount(host: HTMLDivElement, toolbar: HTMLDivElement | null, text: string, onChange: (text: string) => void, ready: (editor: Quill) => void, cancelled: () => boolean) {
    const loaded = await loadEditor(() => cancelled() ? null : host);
    if (!loaded || cancelled()) return;
    const { Quill, TableUp, TableSelection, TableMenuContextmenu } = loaded;
    Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true);
    const table = { full: true, fullSwitch: false };
    const editor: InstanceType<typeof Quill> = new Quill(host, toolbar
                ? { modules: { toolbar: { container: toolbar, handlers: { link: (href: string | false) => applyLink(editor, href), image: (source: string | false) => applyImage(editor, source), table: () => (editor.getModule(TableUp.moduleName) as InstanceType<typeof TableUp>).insertTable(3, 3, 'user') } },
            [TableUp.moduleName]: { ...table, modules: [{ module: TableSelection }, { module: TableMenuContextmenu }] } } }
        : { readOnly: true, modules: { toolbar: false, [TableUp.moduleName]: table } });
    editor.setContents(parseDocument(text).ops);
    editor.history.clear();
    editor.on('text-change', () => onChange(JSON.stringify(editor.getContents())));
    ready(editor);
}

export function DocEditor({ toolbar, text, editing, saving, onChange }: { toolbar: RefObject<HTMLDivElement | null>; text: string; editing: boolean; saving: boolean; onChange: (text: string) => void }) {
    const host = useRef<HTMLDivElement>(null);
    const instance = useRef<Quill | null>(null);
    const locked = useRef(saving);
    locked.current = saving;
    const change = useRef(onChange);
    change.current = onChange;
    useEffect(() => {
        let disposed = false;
        const element = host.current;
        if (element) void mount(element, editing ? toolbar.current : null, text, next => change.current(next), editor => {
            instance.current = editor;
            editor.enable(editing && !locked.current);
        }, () => disposed);
        return () => { disposed = true; instance.current = null; element?.replaceChildren(); element?.classList.remove('ql-container', 'ql-disabled'); toolbar.current?.classList.remove('ql-toolbar'); };
    }, [editing, text, toolbar]);
    useEffect(() => { instance.current?.enable(editing && !saving); }, [editing, saving]);
    return <div className={`rich-text-editor${editing ? '' : ' ro'}`} ref={host} data-testid="document-content" />;
}
