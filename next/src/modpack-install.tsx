import { useState } from 'react';
import { ModpackCheckbox } from './ui/modpack-checkbox';

export function InstallMod({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: (value: { source: string; root: boolean; folder: string }) => void }) {
    const [root, setRoot] = useState(false);
    return <><div className="qscr" /><form className="qdl qw" role="dialog" aria-modal="true" aria-labelledby="install-mod-title" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); onSubmit({ source: String(data.get('source')), root, folder: String(data.get('folder')) }); }}>
        <span className="qic gold"><i className="qmi">extension</i></span><h3 id="install-mod-title">Install a Workshop mod</h3>
        <div className="qfm"><div className="qfl"><label htmlFor="workshop-source">Steam ID or Workshop link</label><input className="qin" id="workshop-source" name="source" defaultValue="https://steamcommunity.com/sharedfiles/filedetails/?id=1779063631" /></div>
            <div className="qfl"><span className="qck"><ModpackCheckbox label="Install as root mod" onChange={setRoot} />Install as root mod</span><span className="qhint" style={{ paddingLeft: 28 }}>Root mods are copied as whole folders to the repo root, for example @CBA_A3, with their addons, signatures and keys</span></div>
            <div className="qfl"><label htmlFor="root-folder">Root folder name (optional)</label><input className="qin ph" id="root-folder" name="folder" placeholder="For example @CBA_A3" /><span className="qhint">Leave blank to use the mod name with an @ prefix</span></div>
        </div><div className="qft"><button type="button" className="qb s" onClick={onCancel}>Cancel</button><button type="submit" className="qb p">Install</button></div>
    </form></>;
}
