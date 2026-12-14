import { useState } from 'react';
import { useCore } from '../../core-context';
import { useCall } from './call';
import { ModpackDialog } from './dialog';
import { nextVersions } from './releases-data';

export function NewReleaseDialog({ previous, onClose, onCreated }: { previous: string; onClose: () => void; onCreated: (version: string) => void }) {
    const options = nextVersions(previous);
    const [selected, setSelected] = useState(options[2].version);
    const { messages } = useCore();
    const create = useCall();
    const submit = () => create.mutate({ method: 'POST', path: `/modpack/releases/${encodeURIComponent(selected)}`, body: {} }, {
        onSuccess: () => { onClose(); messages.show(`Version ${selected} created`); onCreated(selected); },
        onError: error => { onClose(); messages.show(error.error); }
    });
    return <ModpackDialog title="New release" icon="new_releases" onClose={onClose} onSubmit={submit} footer={<div className="qft"><button type="button" className="qb s" onClick={onClose}>Cancel</button><button type="submit" className="qb p" disabled={create.isPending}>Create</button></div>}>
        <div className="qfm"><div className="qprev">Previous version<b>{previous}</b></div><div className="qfl"><label id="release-version-label">New version</label><div className="qrd" role="radiogroup" aria-labelledby="release-version-label">{options.map(option => <div className={`qro${selected === option.version ? ' on' : ''}`} key={option.version} onClick={() => setSelected(option.version)}><span className="rd" role="radio" aria-label={`${option.version} ${option.label}`} aria-checked={selected === option.version} tabIndex={selected === option.version ? 0 : -1} onClick={() => setSelected(option.version)} onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); setSelected(option.version); } }} /><b>{option.version}</b><small>{option.label}</small></div>)}</div></div></div>
    </ModpackDialog>;
}
