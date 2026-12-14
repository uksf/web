import { useState } from 'react';

const files = [
    ['uksf_common.pbo', '', ''], ['uksf_medical.pbo', '', ''], ['uksf_ui.pbo', 'nw', 'NEW'],
    ['cba_main.pbo', 'cf', 'CONFLICT'], ['uksf_debug.pbo', 'fo', 'optionals'],
    ['uksf_weapons_old.pbo', 'rm', 'REMOVED'], ['uksf_vehicles.pbo', '', ''],
];
export function ModpackIntervention({ onCancel }: { onCancel: () => void }) {
    const [selected, setSelected] = useState([true, true, true, false, false, false, true]);
    const [locked, setLocked] = useState(true);
    return <><div className="qscr" /><div className="qdl qw" role="dialog" aria-modal="true" aria-labelledby="pbo-title"><span className="qic amber"><i className="qmi">checklist</i></span><h3 id="pbo-title">Select PBOs to install</h3><p>Zeus Enhanced Extras changed. Choose which files to install</p><div className="qfm"><div className="qpb">{files.map(([name, badge, text], index) => <div className={`qpr${index === 3 ? ' cf' : index === 5 ? ' dim' : ''}`} key={name}><span className="nm">{name}</span>{badge ? <span className={`qbg ${badge}`}>{text}</span> : null}{index === 4 ? <span className="qbg lk" onClick={() => setLocked(false)}><i className="qmi">lock</i>LOCKED</span> : null}<span className="qck"><span className={`bx${selected[index] ? ' on' : index === 4 && locked || index === 5 ? ' off' : ''}`} role="checkbox" aria-label={name} aria-checked={selected[index]} aria-disabled={index === 5 || index === 4 && locked} tabIndex={0} onClick={() => { if (index === 5 || index === 4 && locked) return; setSelected(selected.map((value, i) => i === index ? !value : value)); }} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); event.currentTarget.click(); } }}>{selected[index] ? <i className="qmi">check</i> : null}</span></span></div>)}</div><span className="qhint">CONFLICT means another mod already installs this PBO. Tick it to overwrite. LOCKED was left out on purpose. Click it to unlock</span></div><div className="qft sp"><button type="button" className="qb s" onClick={() => setSelected([true, true, true, true, !locked, false, true])}>Select all</button><span className="f" /><button type="button" className="qb s" onClick={onCancel}>Cancel</button><button type="button" className="qb p" onClick={onCancel}>Next</button></div></div></>;
}
