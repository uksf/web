import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { useAuthState } from '../../../core/auth-context';
import { Select } from '../../../ui/select';
import { useCore } from '../../core-context';
import { useApiMutation } from '../../query';
import { foldersPath, useMembers, useRanks, useUnits, type DocumentPermissions, type DocumentRequest } from './info-api';
import { Modal } from './overlay';
import { initialPermission, PermissionPanel, permissionRequest, type PermissionValue } from './permission-panel';

export type DocTarget =
    | { kind: 'folder'; parent: string; id?: string; name?: string; owner?: string; permissions?: DocumentPermissions; inherited?: DocumentPermissions }
    | { kind: 'document'; folder: string; folderName: string; id?: string; name?: string; owner?: string; permissions?: DocumentPermissions; inherited?: DocumentPermissions };

function path(target: DocTarget) {
    if (target.kind === 'folder') return target.id ? `${foldersPath}/${target.id}` : foldersPath;
    return target.id ? `${foldersPath}/${target.folder}/documents/${target.id}` : `${foldersPath}/${target.folder}/documents`;
}

export function DocDialog({ target, onClose, onSaved }: { target: DocTarget; onClose: () => void; onSaved: () => void }) {
    const { messages } = useCore();
    const { account } = useAuthState();
    const members = useMembers();
    const units = useUnits();
    const ranks = useRanks();
    const [name, setName] = useState(target.name ?? '');
    const [owner, setOwner] = useState(target.owner ?? account?.id ?? '');
    const [viewers, setViewers] = useState<PermissionValue>(() => initialPermission(target.permissions?.viewers, target.inherited?.viewers));
    const [collaborators, setCollaborators] = useState<PermissionValue>(() => initialPermission(target.permissions?.collaborators, target.inherited?.collaborators));
    const save = useApiMutation<DocumentRequest & { parent?: string }>(target.id ? 'PUT' : 'POST', () => path(target));
    const memberOptions = (members.data ?? []).map(member => ({ value: member.id, label: member.displayName }));
    const options = { members: memberOptions, units: (units.data ?? []).map(unit => ({ value: unit.id, label: unit.name })), ranks: [...(ranks.data ?? [])].reverse().map(rank => ({ value: rank.name, label: rank.name })) };
    const ownerName = memberOptions.find(option => option.value === owner)?.label;
    const ready = !!name.trim() && !!owner && !save.isPending;
    const noun = target.kind === 'folder' ? 'folder' : 'document';
    const title = target.id ? `Edit ${noun}` : `Create new ${noun}`;
    const submit = () => {
        if (!ready) return;
        const body = { name, owner, permissions: { viewers: permissionRequest(viewers), collaborators: permissionRequest(collaborators) } };
        save.mutate(target.kind === 'folder' ? { parent: target.parent, ...body } : body, { onSuccess: onSaved, onError: error => messages.failed(error.error) });
    };
    return <Modal label={title} className="dlg3 ddlg" onClose={onClose} form={submit}>
        <div className="dh"><span className="ttl3">{title}</span><span className="f" /><button type="button" className="ib icb lg" aria-label="Close" onClick={onClose}><i className="mi">close</i></button></div>
        <div className="dbd">
            {target.kind === 'document' ? <div className="dsub">{`In ${target.folderName}`}</div> : null}
            <div className="row3">
                                <div className="cf"><label htmlFor="doc-name">{target.kind === 'folder' ? 'Folder name' : 'Document name'}</label><div className="inp2">
                    <input id="doc-name" className={name ? 'v' : ''} placeholder="Name" required value={name} onChange={event => setName(event.target.value)} /><span className="f" /></div></div>
                                <div className="cf"><label>Owner</label><Select label="Owner" options={memberOptions} value={owner} onChange={setOwner} className="inp2">
                    <span className={ownerName ? 'v' : ''}>{ownerName ?? 'Select owner'}</span><span className="f" /><i className="mi">expand_more</i></Select></div>
            </div>
            <PermissionPanel title="Viewers" value={viewers} initial={target.permissions?.viewers} inherited={target.inherited?.viewers} options={options} open={target.kind === 'folder' && !viewers.inherit} onChange={setViewers} />
            <PermissionPanel title="Collaborators" value={collaborators} initial={target.permissions?.collaborators} inherited={target.inherited?.collaborators} options={options} open={false} onChange={setCollaborators} />
        </div>
        <div className="dft2"><span className="f" /><BusyButton busy={save.isPending} type="submit" disabled={!ready} className={`gd${ready ? '' : ' off2'}`}>{target.id ? 'Save' : 'Create'}</BusyButton></div>
    </Modal>;
}
