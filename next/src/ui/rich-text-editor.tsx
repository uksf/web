import { useEffect, useRef } from 'react';
import type { Delta } from 'quill';
import 'quill/dist/quill.core.css';
import 'quill-table-up/index.css';
import './rich-text-editor.css';
import { OpsRichTextEditor, type OpsEditorProps } from './rich-text-ops';

export type { RichText } from './rich-text-ops';
export { plainRichText, caretDelta, intelBlankDelta } from './rich-text-ops';

const toolbarGroups = [
    [['bold', 'format_bold', 'Bold'], ['italic', 'format_italic', 'Italic'], ['underline', 'format_underlined', 'Underline'], ['strike', 'strikethrough', 'Strikethrough']],
    [['blockquote', 'format_quote', 'Quote'], ['code-block', 'code', 'Code block']],
    [['header:1', 'looks_one', 'Heading 1'], ['header:2', 'looks_two', 'Heading 2']],
    [['list:ordered', 'format_list_numbered', 'Numbered list'], ['list:bullet', 'format_list_bulleted', 'Bulleted list'], ['list:check', 'checklist', 'Checklist']],
    [['script:sub', 'subscript', 'Subscript'], ['script:super', 'superscript', 'Superscript'], ['indent:-1', 'format_indent_decrease', 'Decrease indent'], ['indent:+1', 'format_indent_increase', 'Increase indent']],
    [['color', 'format_color_text', 'Text colour'], ['background', 'format_color_fill', 'Highlight colour'], ['align', 'format_align_left', 'Alignment']],
    [['link', 'link', 'Link'], ['image', 'image', 'Image'], ['table', 'table_chart', 'Table'], ['clean', 'format_clear', 'Clear formatting']],
];

export function ToolbarButtons() {
    return <>{toolbarGroups.map((group, index) => <span key={index}>{group.map(([format, icon, label]) => {
        const [name, setting] = format.split(':');
        return <button key={format} type="button" className={`ql-${name}`} value={setting} aria-label={label}>{name === 'strike' ? <s className="mi" aria-hidden="true">S</s> : <i className="mi" aria-hidden="true">{icon}</i>}</button>;
    })}</span>)}</>;
}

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
    return <><div className="rich-text-toolbar" ref={toolbar}><ToolbarButtons /></div><div className="rich-text-editor" ref={host} /></>;
}

export function RichTextEditor(props: { value: Delta; onChange: (value: Delta) => void } | OpsEditorProps) {
    if ('label' in props) return <OpsRichTextEditor {...props} />;
    return <InfoRichTextEditor {...props} />;
}
