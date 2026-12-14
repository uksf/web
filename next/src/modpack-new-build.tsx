import { useState } from 'react';
import { Select } from './ui/select';
import { ModpackCheckbox } from './ui/modpack-checkbox';

export function NewBuild({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: () => void }) {
    const [configuration, setConfiguration] = useState('Development');
    const [branch, setBranch] = useState('main');
    return <><div className="qscr" /><form className="qdl qw" role="dialog" aria-modal="true" aria-labelledby="new-build-title" onSubmit={event => { event.preventDefault(); onSubmit(); }}><span className="qic gold"><i className="qmi">build</i></span><h3 id="new-build-title">New build</h3><p>Run a build from a branch or a commit</p><div className="qfm"><div className="qfl"><label>Configuration</label><Select className="qin" iconClassName="qmi" label="Configuration" value={configuration} options={['Development']} onChange={setConfiguration} /></div><div className="qfl"><label>Branch</label><Select className="qin" iconClassName="qmi" label="Branch" value={branch} options={['main']} onChange={setBranch} /></div><div className="qor">or</div><div className="qfl"><label htmlFor="commit-id">Commit ID</label><input id="commit-id" className="qin ph" placeholder="For example 3f9c2ab" /></div>{['ACE', 'ACRE', 'Air'].map(name => <div className="qfl" key={name}><span className="qck"><ModpackCheckbox label={`Force ${name} build`} />{`Force ${name} build`}</span></div>)}</div><div className="qft"><button type="button" className="qb s" onClick={onCancel}>Cancel</button><button type="submit" className="qb p">Run</button></div></form></>;
}
