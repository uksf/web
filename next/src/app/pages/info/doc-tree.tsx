import { Chevron, Expand } from '../../../ui/expand';
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { rootFolder, type DocumentMetadata, type FolderMetadata } from './info-api';
import { MenuItems } from './overlay';

export type TreeActions = {
    addDocument: (folder: FolderMetadata) => void;
    addFolder: (folder: FolderMetadata) => void;
    editFolder: (folder: FolderMetadata) => void;
    deleteFolder: (folder: FolderMetadata) => void;
    editDocument: (document: DocumentMetadata, folder: FolderMetadata) => void;
    deleteDocument: (document: DocumentMetadata, folder: FolderMetadata) => void;
};

type TreeProps = { folders: FolderMetadata[]; selected: { folder: string | null; document: string | null }; expanded: Set<string>; onToggle: (id: string) => void; actions: TreeActions };

const depth = (level: number) => ({ '--d': level }) as CSSProperties;

function DocumentRow({ document, folder, level, selected, actions }: { document: DocumentMetadata; folder: FolderMetadata; level: number; selected: boolean; actions: TreeActions }) {
    const [menu, setMenu] = useState(false);
    const href = selected ? '/information/docs' : `/information/docs?folder=${folder.id}&document=${document.id}`;
    return <div className={`lrow td${selected ? ' on' : ''}${menu ? ' act' : ''}`} style={depth(level)}>
        <Link to={href} aria-current={selected ? 'page' : undefined}><i className="mi" aria-hidden="true">description</i><span>{document.name}</span></Link>
                {document.canWrite ? <span className="ta"><span className="mw">
            <button type="button" className="ib sm icb" aria-label={`Options for ${document.name}`} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} data-tip="Options"><i className="mi">more_horiz</i>
            </button>{menu ? <MenuItems label={`Options for ${document.name}`} onClose={() => setMenu(false)} items={[{ icon: 'mode_edit', label: 'Edit',
                onClick: () => actions.editDocument(document, folder) }, { icon: 'highlight_off', label: 'Delete', danger: true, onClick: () => actions.deleteDocument(document,
                folder) }]} /> : null}</span>
            </span> : null}
    </div>;
}

function FolderRow({ folder, level, ...props }: TreeProps & { folder: FolderMetadata; level: number }) {
    const [menu, setMenu] = useState(false);
    const { folders, expanded, onToggle, actions, selected } = props;
    const children = folders.filter(item => item.parent === folder.id);
    const empty = children.length === 0 && folder.documents.length === 0;
    const open = expanded.has(folder.id) && !empty;
    return <>
        <div className={`lrow tf${menu ? ' act' : ''}`} style={depth(level)}>
                        <button type="button" className="tt" aria-expanded={empty ? undefined : open} disabled={empty} onClick={() => onToggle(folder.id)}>
                <Chevron open={open} side className={empty ? 'blank' : undefined} /><i className="mi" aria-hidden="true">folder</i><span>{folder.name}</span></button>
                        {folder.canWrite ? <span className="ta">
                <button type="button" className="ib sm icb" aria-label={`Create new document in ${folder.name}`} title="Create new document" onClick={() => actions.addDocument(folder)}><i className="mi">add</i></button>
                <span className="mw"><button type="button" className="ib sm icb" aria-label={`Options for ${folder.name}`} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} data-tip="Options">
                <i className="mi">more_horiz</i>
                </button>{menu ? <MenuItems label={`Options for ${folder.name}`} onClose={() => setMenu(false)} items={[{ icon: 'add', label: 'Add folder',
                    onClick: () => actions.addFolder(folder) }, { icon: 'mode_edit', label: 'Edit', onClick: () => actions.editFolder(folder) },
                    { icon: 'highlight_off', label: 'Delete', danger: true, onClick: () => actions.deleteFolder(folder) }]} /> : null}</span>
                </span> : null}
        </div>
        <Expand open={open}>
            {children.map(child => <FolderRow key={child.id} {...props} folder={child} level={level + 1} />)}
            {folder.documents.map(document => <DocumentRow key={document.id} document={document} folder={folder} level={level} selected={selected.folder === folder.id && selected.document === document.id} actions={actions} />)}
        </Expand>
    </>;
}

export function DocTree(props: TreeProps & { className?: string }) {
    const roots = props.folders.filter(folder => folder.parent === rootFolder);
        return <nav className={`trb list-rows${props.className ? ` ${props.className}` : ''}`} aria-label="Docs">{roots.length === 0 ? <span className="emp3">No folders yet</span> : roots.map(folder => <FolderRow key={folder.id}
            {...props} folder={folder} level={0} />)}</nav>;
}

export function ancestors(folders: FolderMetadata[], folderId: string | null): string[] {
    const byId = new Map(folders.map(folder => [folder.id, folder]));
    const ids: string[] = [];
    let current = folderId;
    while (current && current !== rootFolder && !ids.includes(current)) {
        ids.push(current);
        current = byId.get(current)?.parent ?? null;
    }
    return ids;
}
