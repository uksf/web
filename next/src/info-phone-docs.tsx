import { tree } from './info-docs';
import { Document } from './info-document';

export function InfoPhoneDocs({ document = false }: { document?: boolean }) {
    if (document) return <><a href="/information/docs" className="pn dpk"><i className="mi">menu_book</i><div><span className="k2">Docs</span><b>Medical / Casualty care SOP</b></div><i className="mi">unfold_more</i></a><Document flat /></>;
    return <><div className="ph"><h1>Docs</h1><span className="f" /><a href="/information/docs/new-folder" className="ib" aria-label="Create new folder"><i className="mi">create_new_folder</i></a></div><div className="trb ptree">{tree.map(([type, name, open]) => type === 'folder' ? <div className="tf" key={name}><a href="/information/docs/folder"><i className="mi">{open ? 'expand_more' : 'chevron_right'}</i><i className="mi">folder</i><span>{name}</span></a></div> : <a href="/information/docs/document" className="td" key={name}><i className="mi">description</i><span>{name}</span></a>)}</div></>;
}
