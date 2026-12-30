import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { Checkbox, ModpackDialog } from './dialog';
import { steamPrefix } from './workshop-model';

export type InstallRequest = { steamId: string; rootMod: boolean; folderName?: string };

export function InstallDialog({ pending, spin, onClose, onInstall }: { pending: boolean; spin: boolean; onClose: () => void; onInstall: (request: InstallRequest) => void }) {
    const [source, setSource] = useState('');
    const [root, setRoot] = useState(false);
    const [folder, setFolder] = useState('');
    const [touched, setTouched] = useState(false);
    const missing = !source.trim();
    const submit = () => {
        setTouched(true);
        if (missing) return;
        onInstall({ steamId: source.trim().replace(steamPrefix, ''), rootMod: root, folderName: root && folder.trim() ? folder.trim() : undefined });
    };
    return (
        <ModpackDialog
            title="Install a Workshop mod"
            icon="extension"
            onClose={onClose}
            onSubmit={submit}
            footer={
                <div className="qft">
                    <button type="button" className="qb s" onClick={onClose}>
                        Cancel
                    </button>
                    <BusyButton busy={pending} spin={spin} type="submit" className="qb p" disabled={missing}>
                        Install
                    </BusyButton>
                </div>
            }
        >
            <div className="qfm">
                <div className="qfl">
                    <label htmlFor="workshop-source">Steam ID or Workshop link</label>
                    <input
                        className="qin"
                        id="workshop-source"
                        value={source}
                        required
                        aria-invalid={(touched && missing) || undefined}
                        onBlur={() => setTouched(true)}
                        onChange={(event) => setSource(event.target.value)}
                    />
                    {touched && missing ? <span className="qerr">Steam ID is required</span> : null}
                </div>
                <div className="qfl">
                    <span className="qck">
                        <Checkbox label="Install as root mod" checked={root} onChange={setRoot} />
                        Install as root mod
                    </span>
                    <span className="qhint mpk-indent">Root mods are copied as whole folders to the repo root, for example @CBA_A3, with their addons, signatures and keys</span>
                </div>
                <div className="qfl">
                    <label htmlFor="root-folder">Root folder name (optional)</label>
                    <input className="qin" id="root-folder" placeholder="For example @CBA_A3" value={folder} disabled={!root} onChange={(event) => setFolder(event.target.value)} />
                    <span className="qhint">Leave blank to use the mod name with an @ prefix</span>
                </div>
            </div>
        </ModpackDialog>
    );
}
