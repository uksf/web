import { SkeletonOf } from '../../skeleton';
import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import { useCore } from '../../core-context';
import { loadFailed, useApiQuery, useSetApiData } from '../../query';
import { ToolbarButtons } from '../../../ui/rich-text-editor';
import { timeAgo } from '../../time';
import { DocEditor, parseDocument } from './doc-editor';
import { documentPath, type DocumentContent, type DocumentMetadata } from './info-api';

export function headings(text: string): string[] {
    const result: string[] = [];
    let line = '';
    for (const op of parseDocument(text).ops) {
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
        return <nav className="toc" aria-label="On this page">
        <b>On this page</b>{list.map((heading, index) => <button type="button" key={`${index}${heading}`} className={index === active ? 'on' : ''} onClick={() => jump(index)}>{heading}</button>)}</nav>;
}

export function DocView({ metadata, crumb, toc, onEditing }: { metadata: DocumentMetadata; crumb: string; toc: boolean; onEditing: (editing: boolean) => void }) {
    const { api, messages } = useCore();
    const path = `${documentPath(metadata.folder, metadata.id)}/content`;
    const content = useApiQuery<DocumentContent>(path, { staleTime: 0 }, { handleForbidden: false });
    const setData = useSetApiData();
    const [editing, setEditing] = useState(false);
    const [original, setOriginal] = useState<DocumentContent | null>(null);
    const [saving, setSaving] = useState(false);
    const draft = useRef<string | null>(null);
    useEffect(() => {
        onEditing(editing);
        return () => onEditing(false);
    }, [editing, onEditing]);
    const toolbar = useRef<HTMLDivElement>(null);
    const save = () => {
        if (saving || !original) return;
        setSaving(true);
        const text = draft.current ?? original.text;
        api.request<DocumentContent>('PUT', path, { newText: text, lastKnownUpdated: original.lastUpdated }, { handleForbidden: false })
            .then(saved => {
                draft.current = null;
                setOriginal(null);
                setEditing(false);
                setData<DocumentContent>(path, () => saved);
            })
            .catch((error: { error?: string }) => messages.failed(error.error ?? 'The document was not saved'))
            .finally(() => setSaving(false));
    };
    const failed = loadFailed(content) && !editing;
    const failure = failed && content.error?.statusCode ? content.error.error : null;
    useEffect(() => { if (failure) messages.failed(failure); }, [failure, messages]);
    const updated = content.data?.lastUpdated ?? metadata.lastUpdated;
    return <>
        <div className="rc"><article className="art2" data-testid="document">
            <header className="dhd"><div className="dm"><div className="dt">{crumb ? <span className="crumb">{crumb}</span> : null}<h1>{metadata.name}</h1></div><span className="upd">{editing ? 'Editing' : saving ? 'Saving' : `Updated ${timeAgo(updated)}`}</span>
                {metadata.canWrite && content.data ? editing
                    ? <BusyButton busy={saving} type="button" className="gd" onClick={save}>Save</BusyButton>
                    : <button type="button" className="gb" disabled={saving} onClick={() => { draft.current = null; setOriginal(content.data); setEditing(true); }}><i className="mi">edit</i>Edit</button> : null}
            </div>
            {editing ? <div className="rich-text-toolbar" ref={toolbar} inert={saving}><ToolbarButtons /></div> : null}</header>
            <div className="doc-body">{content.isPending ? <SkeletonOf shape="lines" label="Loading document" />
                : failed || !content.data ? <span className="emp3">The document did not load</span>
                : <DocEditor toolbar={toolbar} text={editing && original ? original.text : content.data.text}
                            editing={editing} saving={saving} onChange={text => { draft.current = text; }} />}</div>
        </article></div>
        {toc && !editing && content.data ? <Contents text={content.data.text} /> : null}
    </>;
}
