import { Fragment } from 'react';
import type { DialogCatalog, DialogItem } from '../dialog-types';
import { ConfirmDialog } from './confirm-dialog';
import { MessageDialog } from './message-dialog';

function Confirmation({ item }: { item: DialogItem }) {
    const [cancel, confirm] = item.buttons;
    return <ConfirmDialog title={item.heading} body={item.body ?? ''} icon={item.icon} tone={item.tone} cancelLabel={cancel.label} confirmLabel={confirm.label} confirmTone={confirm.tone === 'r' ? 'r' : 'p'} />;
}

function Message({ item }: { item: DialogItem }) {
    return <MessageDialog title={item.heading} body={item.body} detail={item.pre} icon={item.icon} tone={item.tone} actions={item.buttons} />;
}

export function DialogCatalogView({ catalog, kind }: { catalog: DialogCatalog; kind: 'confirm' | 'message' }) {
    return <div className="qcat">
        <h1>{catalog.title}</h1>
        <p className="qlead">{catalog.qlead}</p>
        {catalog.sections.map(section => <Fragment key={section.name}>
            <h2>{section.name}</h2>
            {section.dialogs ? <div className="qgrid">{section.dialogs.map(item => <div className="qcell" key={`${item.source}:${item.heading}`}>{kind === 'confirm' ? <Confirmation item={item} /> : <Message item={item} />}<span className="qsrc">{item.source}</span></div>)}</div> : <ul className="qelse">{section.notes?.map(note => <li key={note}>{note}</li>)}</ul>}
        </Fragment>)}
    </div>;
}
