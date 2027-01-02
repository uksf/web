import { useRunning } from '../../../ui/use-running';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCore } from '../../core-context';
import { loadFailed, useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, PageLoading } from '../../states';
import { DocDialog, type DocTarget } from './doc-dialog';
import { ancestors, DocTree, type TreeActions } from './doc-tree';
import { DocView } from './doc-view';
import { documentPath, foldersPath, rootFolder, useFolders, useRefetch, type DocumentMetadata, type FolderMetadata } from './info-api';
import { Confirm } from './overlay';
import './section.css';

type Deleting = { title: string; body: string; action: string; path: string } | null;

function selectionDeleted(path: string, folder: string | null, documentId: string | null, folders: FolderMetadata[]) {
    if (!folder || !documentId) return false;
    if (path === documentPath(folder, documentId)) return true;
    const prefix = `${foldersPath}/`;
    const id = path.startsWith(prefix) ? path.slice(prefix.length) : '';
    if (!id || id.includes('/')) return false;
    return ancestors(folders, folder).includes(id);
}

function crumbOf(folders: FolderMetadata[], metadata: DocumentMetadata) {
    const names = new Map(folders.map(folder => [folder.id, folder.name]));
    return ancestors(folders, metadata.folder).reverse().map(id => names.get(id) ?? '').join(' / ');
}

export function DocsPage() {
    const [params, setParams] = useSearchParams();
    const phone = usePhone();
    const { api, messages } = useCore();
    const refetch = useRefetch();
    const folders = useFolders();
    const folder = params.get('folder');
    const documentId = params.get('document');
    const metadata = useApiQuery<DocumentMetadata>(folder && documentId ? documentPath(folder, documentId) : null, { staleTime: 0, retry: false }, { handleForbidden: false });
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [treeHidden, setTreeHidden] = useState(false);
    const [picking, setPicking] = useState(false);
    const [dialog, setDialog] = useState<DocTarget | null>(null);
    const [deleting, setDeleting] = useState<Deleting>(null);
    const all = folders.data ?? [];
    const reload = () => void refetch(foldersPath);

    const [editing, setEditing] = useState(false);
    const lost = loadFailed(metadata);
    const drafting = editing && !!metadata.data;
    useEffect(() => {
        if (!lost) return;
        if (drafting) {
            messages.failed('You can no longer open this document', { body: 'Copy your text before you leave this page. Saving it may fail' });
            return;
        }
        messages.failed(metadata.error?.error ?? 'The document did not load');
        setParams({}, { replace: true });
    }, [lost, drafting, metadata.error, messages, setParams]);
    const selectedFolder = metadata.data?.folder ?? null;
    useEffect(() => {
        if (!selectedFolder || !folders.data) return;
        setExpanded(current => new Set([...current, ...ancestors(folders.data, selectedFolder)]));
        setPicking(false);
    }, [selectedFolder, folders.data]);

    const expand = (id: string) => setExpanded(current => new Set([...current, id]));
    const actions: TreeActions = {
        addDocument: target => setDialog({ kind: 'document', folder: target.id, folderName: target.name, inherited: target.effectivePermissions }),
        addFolder: target => setDialog({ kind: 'folder', parent: target.id, inherited: target.parent === rootFolder ? target.permissions : target.inheritedPermissions }),
        editFolder: target => setDialog({ kind: 'folder', parent: target.parent, id: target.id, name: target.name, owner: target.owner, permissions: target.permissions, inherited: target.inheritedPermissions }),
        deleteFolder: target => setDeleting({ title: `Delete the folder ${target.name}?`, body: 'Its folders and documents are deleted too. This cannot be undone', action: 'Delete folder', path: `${foldersPath}/${target.id}` }),
                editDocument: (target, parent) => setDialog({ kind: 'document', folder: parent.id, folderName: parent.name, id: target.id, name: target.name, owner: target.owner, permissions: target.permissions,
            inherited: target.inheritedPermissions }),
        deleteDocument: (target, parent) => setDeleting({ title: `Delete the document ${target.name}?`, body: 'This cannot be undone', action: 'Delete document', path: documentPath(parent.id, target.id) })
    };
    const saved = () => {
        const edited = dialog;
        if (edited && !edited.id) expand(edited.kind === 'folder' ? edited.parent : edited.folder);
        setDialog(null);
    };
    const { track, running } = useRunning();
    const remove = (target: NonNullable<Deleting>) => {
        track(target.path, api.request('DELETE', target.path))
            .then(() => { if (selectionDeleted(target.path, folder, documentId, all)) setParams({}); })
            .catch((error: { error?: string }) => messages.failed(error.error ?? 'The delete did not complete'))
            .finally(() => { setDeleting(current => current?.path === target.path ? null : current); reload(); });
    };
    const toggle = (id: string) => setExpanded(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
        const tree = folders.isPending ? <PageLoading shape="lines" label="Loading docs" /> : folders.isError ? <PageFailed title="Docs did not load" onRetry={() => refetch(foldersPath)} /> : <DocTree folders={all} selected={{ folder,
        document: documentId }} expanded={expanded} onToggle={toggle} actions={actions} className={phone ? 'ptree' : undefined} />;
    const createRoot = () => setDialog({ kind: 'folder', parent: rootFolder });
    const view = metadata.data ? <DocView key={metadata.data.id} metadata={metadata.data} crumb={crumbOf(all, metadata.data)} toc={treeHidden && !phone} onEditing={setEditing} /> : null;
    const overlays = <>
        {dialog ? <DocDialog target={dialog} onClose={() => setDialog(null)} onSaved={saved} /> : null}
        {deleting ? <Confirm title={deleting.title} body={deleting.body} confirm={deleting.action} busy={running(deleting.path)} onCancel={() => setDeleting(null)} onConfirm={() => remove(deleting)} /> : null}
    </>;

    if (phone) {
        const showTree = !metadata.data || picking;
        return <div className="info info-docs-phone" data-testid="docs">
            {showTree ? <><div className="ph"><Link className="ib icb lg" to="/information" aria-label="Back to Information"><i className="mi">arrow_back</i></Link><h1>Docs</h1><span className="f" /><button type="button" className="ib icb lg" aria-label="Create new folder" onClick={createRoot}><i className="mi">create_new_folder</i></button></div>{tree}</>
                                : <><button type="button" className="pn dpk" onClick={() => setPicking(true)}><i className="mi">menu_book</i><div><span className="k2">Docs</span>
                    <b>{metadata.data ? `${crumbOf(all, metadata.data)} / ${metadata.data.name}` : ''}</b></div><i className="mi">unfold_more</i></button>{view}</>}
            {overlays}
        </div>;
    }
    return <div className="info info-docs" data-testid="docs">
        {treeHidden ? <button type="button" className="gb ob" onClick={() => setTreeHidden(false)}><i className="mi">menu_book</i>Docs</button>
                        : <aside className="tr"><div className="trh"><Link className="ib icb lg" to="/information" aria-label="Back to Information"><i className="mi">arrow_back</i></Link><span className="k2">Docs</span><span className="f" />
                <button type="button" className="ib icb lg" aria-label="Create new folder" title="Create new folder" onClick={createRoot}><i className="mi">create_new_folder</i></button>
                <button type="button" className="ib icb lg" aria-label="Hide docs" title="Hide docs" onClick={() => setTreeHidden(true)}><i className="mi">first_page</i></button></div>{tree}</aside>}
                <div className="rd">{view ?? (metadata.isPending && folder && documentId ? <PageLoading shape="lines" label="Loading document" /> : <div className="rc"><div className="emp" data-state="empty">
            <i className="mi">menu_book</i><b>Select a document from the left</b></div></div>)}</div>
        {overlays}
    </div>;
}
