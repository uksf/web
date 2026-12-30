import { BusyButton } from '../../../ui/busy-button';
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
    const submit = () =>
        create.mutate(
            { method: 'POST', path: `/modpack/releases/${encodeURIComponent(selected)}`, body: {} },
            {
                onSuccess: () => {
                    onClose();
                    messages.done(`Version ${selected} created`);
                    onCreated(selected);
                },
                onError: (error) => {
                    onClose();
                    messages.failed(error.error);
                }
            }
        );
    return (
        <ModpackDialog
            title="New release"
            icon="new_releases"
            onClose={onClose}
            onSubmit={submit}
            footer={
                <div className="qft">
                    <button type="button" className="qb s" onClick={onClose}>
                        Cancel
                    </button>
                    <BusyButton busy={create.isPending} type="submit" className="qb p">
                        Create
                    </BusyButton>
                </div>
            }
        >
            <div className="qfm">
                <div className="qprev">
                    Previous version<b>{previous}</b>
                </div>
                <div className="qfl">
                    <label id="release-version-label">New version</label>
                    <div className="qrd list-flush" role="radiogroup" aria-labelledby="release-version-label">
                        {options.map((option) => {
                            const on = selected === option.version;
                            return (
                                <label className={`lrow s42 qro${on ? ' on' : ''}`} key={option.version}>
                                    <input
                                        className="rd"
                                        type="radio"
                                        name="release-version"
                                        value={option.version}
                                        checked={on}
                                        aria-label={`${option.version} ${option.label}`}
                                        onChange={() => setSelected(option.version)}
                                    />
                                    <b>{option.version}</b>
                                    <small>{option.label}</small>
                                </label>
                            );
                        })}
                    </div>
                </div>
            </div>
        </ModpackDialog>
    );
}
