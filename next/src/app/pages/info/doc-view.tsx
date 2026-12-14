import { useEffect, useRef, useState } from 'react';
import { useCore } from '../../core-context';
import { useApiQuery, useSetApiData } from '../../query';
import { timeAgo } from '../../time';
import { DocEditor, parseDocument } from './doc-editor';
import { documentPath, type DocumentContent, type DocumentMetadata } from './info-api';

type Op = { insert?: unknown; attributes?: { header?: number } };

const isOp = (value: unknown): value is Op => typeof value === 'object' && value !== null;

export function headings(text: string): string[] {
    const result: string[] = [];
    let line = '';
    for (const op of parseDocument(text).ops.filter(isOp)) {
        if (typeof op.insert !== 'string') continue;
        const parts = op.insert.split('\n');
        parts.forEach((part, index) => {
            line += part;
            if (index === parts.length - 1) return;
            if (op.attributes?.header && line.trim()) result.push(line.trim());
            line = '';
        });
    }
    return result;
}

function Contents({ text }: { text: string }) {
    const [active, setActive] = useState(0);
    const list = headings(text);
    if (!list.length) return null;
    const jump = (index: number) => {
        setActive(index);
        document.querySelectorAll('[data-testid="document-content"] :is(h1,h2,h3,h4,h5,h6)')[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    return <nav className="toc" aria-label="On this page"><b>On this page</b>{list.map((heading, index) => <button type="button" key={`${index}${heading}`} className={index === active ? 'on' : ''} onClick={() => jump(index)}>{heading}</button>)}</nav>;
}

export function DocView({ metadata, crumb, toc }: { metadata: DocumentMetadata; crumb: string; toc: boolean }) {
    const { api, messages } = useCore();
    const path = `${documentPath(metadata.folder, metadata.id)}/content`;
    const content = useApiQuery<DocumentContent>(path, { staleTime: 0 });
    const setData = useSetApiData();
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const draft = useRef<string | null>(null);
    const save = () => {
        if (saving || !content.data) return;
        setEditing(false);
        setSaving(true);
        api.request<DocumentContent>('PUT', path, { newText: draft.current ?? content.data.text, lastKnownUpdated: content.data.lastUpdated })
            .then(saved => setData<DocumentContent>(path, () => saved))
            .catch((error: { error?: string }) => messages.show(error.error ?? 'The document was not saved'))
            .finally(() => { setSaving(false); draft.current = null; });
    };
    const failure = content.isError && content.error?.statusCode ? content.error.error : null;
    useEffect(() => { if (failure) messages.show(failure); }, [failure, messages]);
    const updated = content.data?.lastUpdated ?? metadata.lastUpdated;
    return <>
        <div className="rc"><article className="art2" data-testid="document">
            <div className="dm"><span className="crumb">{crumb}</span><span className="f" /><span className="upd">{editing ? 'Editing' : saving ? 'Saving' : `Updated ${timeAgo(updated)}`}</span>
                {metadata.canWrite && content.data ? editing
                    ? <button type="button" className="gd" onClick={save}><i className="mi">check</i>Save</button>
                    : <button type="button" className="gb" disabled={saving} onClick={() => { draft.current = null; setEditing(true); }}><i className="mi">edit</i>Edit</button> : null}
            </div>
            {editing ? null : <h1>{metadata.name}</h1>}
            {content.isPending ? <span className="emp3" role="status">Loading document</span> : content.isError ? <span className="emp3">The document did not load</span> : <DocEditor text={content.data.text} editing={editing} onChange={text => { draft.current = text; }} />}
        </article></div>
        {toc && !editing && content.data ? <Contents text={content.data.text} /> : null}
    </>;
}
