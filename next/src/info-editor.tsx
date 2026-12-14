import { useRef } from 'react';
import type { Delta } from 'quill';
import { RichTextEditor } from './ui/rich-text-editor';
import { delta } from './info-document';

const columns = ['role', 'tourniquets', 'bandages', 'blood'];
const rows = [['Role', 'Tourniquets', 'Bandages', 'Blood'], ['Rifleman', '2', '6', '0'], ['Combat Medic', '6', '20', '4']];
export const infoEditorValue = { ops: [
    { insert: 'Casualty care SOP\n', attributes: { header: 1 } },
    ...delta.ops.filter(op => !('attributes' in op && op.attributes?.table)).slice(0, -12),
    ...columns.map(colId => ({ insert: { 'table-up-col': { width: '25%', tableId: 'kit', colId, full: true } } })),
    ...rows.flatMap((row, index) => row.flatMap((text, column) => [
        { insert: text },
        { insert: '\n', attributes: { 'table-up-cell-inner': { tableId: 'kit', rowId: `row-${index}`, colId: columns[column], rowspan: 1, colspan: 1, tag: index === 0 ? 'th' : 'td', wrapTag: 'tbody' } } },
    ])),
] } as unknown as Delta;

export function InfoEditor({ onSubmit }: { onSubmit: (value: Delta) => void }) {
    const current = useRef(infoEditorValue);
    return <article className="art2"><div className="dm"><span className="crumb">Medical / Casualty care SOP</span><span className="f" /><span className="upd">Editing</span><button type="button" className="gd" onClick={() => onSubmit(current.current)}><i className="mi">check</i>Save</button></div><RichTextEditor value={infoEditorValue} onChange={(next: Delta) => { current.current = next; }} /></article>;
}
