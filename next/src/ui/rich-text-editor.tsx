import { useEffect, useRef } from 'react';
import type { Delta } from 'quill';
import 'quill/dist/quill.core.css';
import 'quill-table-up/index.css';
import './rich-text-editor.css';
import { OpsRichTextEditor, type OpsEditorProps } from './rich-text-ops';
import { AddressButton, applyImage, applyLink } from './rich-text-link';
import { loadEditor } from './load-editor';
import { Select } from './select';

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

const toolbarMenus: Record<string, [string, string][]> = {
    color: [['', 'Default'], ['#fec400', 'Gold'], ['#e0736a', 'Red'], ['#6fb87a', 'Green'], ['#7fb0e0', 'Blue']],
    background: [['', 'None'], ['#5c4a10', 'Gold'], ['#5a2622', 'Red'], ['#264a2c', 'Green'], ['#22405c', 'Blue']],
    align: [['', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['justify', 'Justify']],
};

function ToolbarMenu({ format, icon, label }: { format: string; icon: string; label: string }) {
    const native = useRef<HTMLSelectElement>(null);
    const choices = toolbarMenus[format];
    const options = choices.map(([value, name]) => ({ value, label: name, content: value.startsWith('#') ? <span className="swatch"><i style={{ background: value }} />{name}</span> : name }));
    const apply = (value: string) => setTimeout(() => {
        if (!native.current) return;
        native.current.value = value;
        native.current.dispatchEvent(new Event('change'));
    });
    return <><Select label={label} options={options} value="unset" onChange={apply}><i className="mi" aria-hidden="true">{icon}</i></Select>
        <select style={{ display: 'none' }} ref={native} className={`ql-${format}`}>{choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></>;
}

function ToolbarAddress({ kind }: { kind: 'link' | 'image' }) {
    const native = useRef<HTMLSelectElement>(null);
    const apply = (address: string | false) => {
        if (!native.current) return;
        native.current.replaceChildren(new Option('', address || ''));
        native.current.selectedIndex = 0;
        native.current.dispatchEvent(new Event('change'));
    };
    return <><AddressButton kind={kind} onApply={apply} /><select style={{ display: 'none' }} ref={native} className={`ql-${kind}`} /></>;
}

export function ToolbarButtons() {
    return <>{toolbarGroups.map((group, index) => <span key={index}>{group.map(([format, icon, label]) => {
        if (toolbarMenus[format]) return <ToolbarMenu key={format} format={format} icon={icon} label={label} />;
        if (format === 'link' || format === 'image') return <ToolbarAddress key={format} kind={format} />;
        const [name, setting] = format.split(':');
        return <button key={format} type="button" className={`ql-${name}`} value={setting} aria-label={label}><i className="mi" aria-hidden="true">{icon}</i></button>;
    })}</span>)}</>;
}

export async function mountRichTextEditor(host: HTMLDivElement, toolbar: HTMLDivElement, value: Delta, onChange: (value: Delta) => void, cancelled: () => boolean = () => false) {
    const loaded = await loadEditor(() => cancelled() ? null : host);
    if (!loaded || cancelled()) return;
    const { Quill, TableUp, TableSelection, TableMenuContextmenu } = loaded;
    Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true);
    const editor = new Quill(host, { modules: {
        toolbar: { container: toolbar, handlers: { link: (href: string | false) => applyLink(editor, href), image: (source: string | false) => applyImage(editor, source), table: () => (editor.getModule(TableUp.moduleName) as InstanceType<typeof TableUp>).insertTable(3, 3, 'user') } },
        [TableUp.moduleName]: { full: true, modules: [{ module: TableSelection }, { module: TableMenuContextmenu }] },
    } });
    editor.setContents(value);
    editor.history.clear();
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
