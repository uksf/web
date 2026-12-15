type DeltaOp = { insert: string; attributes?: { header?: number; list?: string; table?: string } };
export const delta: { ops: DeltaOp[] } = { ops: [
    { insert: 'This SOP covers casualty handling from point of wounding to handover at the CCP. Every member must know the drills in sections 1 and 2.\n' },
    { insert: '1. Care under fire' }, { insert: '\n', attributes: { header: 2 } },
    { insert: 'Return fire and win the firefight.' }, { insert: '\n', attributes: { list: 'ordered' } },
    { insert: 'Direct the casualty to move to cover, or drag them if they cannot.' }, { insert: '\n', attributes: { list: 'ordered' } },
    { insert: 'Apply a tourniquet to any catastrophic limb bleed.' }, { insert: '\n', attributes: { list: 'ordered' } },
    { insert: '2. Tactical field care' }, { insert: '\n', attributes: { header: 2 } },
    { insert: 'Check airway, breathing, and circulation.' }, { insert: '\n', attributes: { list: 'bullet' } },
    { insert: 'Pack and dress wounds. Give fluids if the casualty is in shock.' }, { insert: '\n', attributes: { list: 'bullet' } },
    { insert: 'Send a 9-liner to the troop net.' }, { insert: '\n', attributes: { list: 'bullet' } },
    { insert: '3. Kit carried by role' }, { insert: '\n', attributes: { header: 2 } },
    ...[['Role', 'Tourniquets', 'Bandages', 'Blood'], ['Rifleman', '2', '6', '0'], ['Combat Medic', '6', '20', '4']].flatMap((row, index) => row.flatMap(text => [{ insert: text }, { insert: '\n', attributes: { table: `row-${index}` } }])),
] };

type Line = { text: string; format: string; table?: string };
function lines() {
    const result: Line[] = [];
    let text = '';
    for (const op of delta.ops) {
        const attrs = 'attributes' in op ? op.attributes : undefined;
        const segments = op.insert.split('\n');
        for (let i = 0; i < segments.length; i++) {
            text += segments[i];
            if (i < segments.length - 1) {
                result.push({ text, format: attrs?.header ? 'heading' : attrs?.list ?? (attrs?.table ? 'table' : 'paragraph'), table: attrs?.table });
                text = '';
            }
        }
    }
    return result;
}

function DeltaContent() {
    const groups: Line[][] = [];
    for (const line of lines()) {
        const prior = groups.at(-1);
        if (prior && ['ordered', 'bullet', 'table'].includes(line.format) && prior[0].format === line.format) prior.push(line);
        else groups.push([line]);
    }
    return <>{groups.map((group, index) => {
        const type = group[0].format;
        if (type === 'heading') return <div className="h2" key={index}>{group[0].text}</div>;
        if (type === 'paragraph') return <p className="lede" key={index}>{group[0].text}</p>;
        if (type === 'ordered' || type === 'bullet') {
            const items = group.map((line, i) => <li key={i}>{line.text}</li>);
            return type === 'ordered' ? <ol key={index}>{items}</ol> : <ul key={index}>{items}</ul>;
        }
        const rows = group.reduce<Line[][]>((all, line) => {
            if (!all.length || all[all.length - 1][0].table !== line.table) all.push([]);
            all[all.length - 1].push(line);
            return all;
        }, []);
        return <table className="kt" key={index}><thead><tr>{rows[0]?.map((cell, c) => <th key={c}>{cell.text}</th>)}</tr></thead><tbody>{rows.slice(1).map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}>{cell.text}</td>)}</tr>)}</tbody></table>;
    })}</>;
}

export function Document({ flat = false }: { flat?: boolean }) {
    return <article className={`art2${flat ? ' flat' : ''}`}><div className="dm"><span className="crumb">Medical / Casualty care SOP</span><span className="f" /><span className="upd">Updated 3 days ago</span><a href="/information/docs/editing" className="gb"><i className="mi">edit</i>Edit</a></div><h1>Casualty care SOP</h1><DeltaContent /></article>;
}
