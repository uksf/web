import { useEffect, useRef } from 'react';
import type { Delta } from 'quill';
import 'quill/dist/quill.core.css';
import 'quill-table-up/index.css';
import './rich-text-editor.css';
import { OpsRichTextEditor, type OpsEditorProps } from './rich-text-ops';

export type { RichText } from './rich-text-ops';
export { plainRichText, caretDelta, intelBlankDelta } from './rich-text-ops';

export const toolbarGroups = [
    [['bold', 'format_bold'], ['italic', 'format_italic'], ['underline', 'format_underlined'], ['strike', 'strikethrough']],
    [['blockquote', 'format_quote'], ['code-block', 'code']],
    [['header:1', 'looks_one'], ['header:2', 'looks_two']],
    [['list:ordered', 'format_list_numbered'], ['list:bullet', 'format_list_bulleted'], ['list:check', 'checklist']],
    [['script:sub', 'subscript'], ['script:super', 'superscript'], ['indent:-1', 'format_indent_decrease'], ['indent:+1', 'format_indent_increase']],
    [['color', 'format_color_text'], ['background', 'format_color_fill'], ['align', 'format_align_left']],
    [['link', 'link'], ['image', 'image'], ['table', 'table_chart'], ['clean', 'format_clear']],
];

export async function mountRichTextEditor(host: HTMLDivElement, toolbar: HTMLDivElement, value: Delta, onChange: (value: Delta) => void, cancelled: () => boolean = () => false) {
    const [{ default: Quill }, { default: TableUp, TableSelection, TableMenuContextmenu }] = await Promise.all([import('quill'), import('quill-table-up')]);
    if (cancelled()) return;
    Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true);
    const editor = new Quill(host, { modules: {
        toolbar: { container: toolbar, handlers: { table: () => (editor.getModule(TableUp.moduleName) as InstanceType<typeof TableUp>).insertTable(3, 3, 'user') } },
        [TableUp.moduleName]: { full: true, modules: [{ module: TableSelection }, { module: TableMenuContextmenu }] },
    } });
    editor.setContents(value);
    editor.on('text-change', () => onChange(editor.getContents()));
}

function InfoRichTextEditor({ value, onChange }: { value: Delta; onChange: (value: Delta) => void }) {
    const host = useRef<HTMLDivElement>(null);
    const toolbar = useRef<HTMLDivElement>(null);
    const change = useRef(onChange);
    change.current = onChange;
    useEffect(() => {
        let disposed = false;
        if (host.current && toolbar.current) void mountRichTextEditor(host.current, toolbar.current, value, next => change.current(next), () => disposed);
        return () => { disposed = true; host.current?.replaceChildren(); };
    }, []);
    return <><div className="rich-text-toolbar" ref={toolbar}>{toolbarGroups.map((group, index) => <span key={index}>{group.map(([format, icon]) => { const [name, setting] = format.split(':'); return <button key={format} type="button" className={`ql-${name}`} value={setting} aria-label={icon}><i className="mi">{icon}</i></button>; })}</span>)}</div><div className="rich-text-editor" ref={host} /></>;
}

export function RichTextEditor(props: { value: Delta; onChange: (value: Delta) => void } | OpsEditorProps) {
    if ('label' in props) return <OpsRichTextEditor {...props} />;
    return <InfoRichTextEditor {...props} />;
}
