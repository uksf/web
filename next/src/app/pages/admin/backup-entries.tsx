import { useState } from 'react';

export type BackupEntry = { id: string; path: string; entryType: number; recursive: boolean; includePatterns: string[]; excludes: string[]; enabled: boolean };

function withRule(entry: BackupEntry, rule: string): BackupEntry {
    const trimmed = rule.trim();
    return trimmed.startsWith('!') ? { ...entry, excludes: [...entry.excludes, trimmed.slice(1).trim()] } : { ...entry, includePatterns: [...entry.includePatterns, trimmed] };
}

function RuleInput({ onAdd, onCancel }: { onAdd: (rule: string) => void; onCancel: () => void }) {
    const [value, setValue] = useState('');
    const add = () => { const trimmed = value.trim(); if (!trimmed || trimmed === '!') return; onAdd(trimmed); setValue(''); };
    return <div className="addr"><div className="inp2"><input className={value ? 'val' : 'ph'} placeholder="*.Arma3Profile or !DevRun_*" aria-label="New rule" autoFocus value={value} onChange={event => setValue(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') add(); if (event.key === 'Escape') onCancel(); }} /></div><small>*.Arma3Profile keeps only those files. !DevRun_* leaves them out. Press Enter to add</small></div>;
}

function Rules({ entry, keep, onUpdate }: { entry: BackupEntry; keep: boolean; onUpdate: (entry: BackupEntry) => void }) {
    const patterns = keep ? entry.includePatterns : entry.excludes;
    if (!patterns.length) return null;
    const without = (pattern: string) => keep ? { ...entry, includePatterns: patterns.filter(item => item !== pattern) } : { ...entry, excludes: patterns.filter(item => item !== pattern) };
    return <div className="rln"><span>{keep ? 'Keep only' : 'Leave out'}</span><div className="ru">{patterns.map(pattern => <span className={keep ? 'rl' : 'rl x'} key={pattern}>{pattern}<button type="button" className="mi" aria-label={`Remove ${pattern}`} onClick={() => onUpdate(without(pattern))} data-tip="Remove">close</button></span>)}</div></div>;
}

export function BackupEntries({ entries, onUpdate, onDelete }: { entries: BackupEntry[]; onUpdate: (entry: BackupEntry) => void; onDelete: (entry: BackupEntry) => void }) {
    const [adding, setAdding] = useState<string>();
    return <div className="pn bp bk2"><h3>{`Backed up (${entries.length})`}</h3>{entries.length ? null : <div className="est"><i className="mi">folder_off</i><b>Nothing is backed up yet</b><span>Pick a folder in Browse to back it up</span></div>}{entries.map(entry => <div className="lrow stack en" key={entry.id}>
        <div className="erow"><i className="mi">{entry.entryType === 0 ? 'folder' : 'description'}</i><span className="mono">{entry.path}</span><span className="f" /><button type="button" className="mi dlx icb" aria-label={`Stop backing up ${entry.path}`} onClick={() => onDelete(entry)} data-tip="Stop backing up">delete_outline</button></div>
        <div className="erow" style={{ gap: 20, flexWrap: 'wrap' }}><button type="button" className="chk2" role="switch" aria-checked={entry.enabled} onClick={() => onUpdate({ ...entry, enabled: !entry.enabled })}><span className={entry.enabled ? 'tg2' : 'tg2 off'} />In the nightly run</button>{entry.entryType === 0 ? <button type="button" className="chk2" role="checkbox" aria-checked={entry.recursive} onClick={() => onUpdate({ ...entry, recursive: !entry.recursive })}><i className="mi">{entry.recursive ? 'check_box' : 'check_box_outline_blank'}</i>Include subfolders</button> : null}</div>
        <Rules entry={entry} keep onUpdate={onUpdate} /><Rules entry={entry} keep={false} onUpdate={onUpdate} />
        {entry.entryType !== 0 ? null : adding === entry.id ? <RuleInput onAdd={rule => onUpdate(withRule(entry, rule))} onCancel={() => setAdding(undefined)} /> : <button type="button" className="tlk" onClick={() => setAdding(entry.id)}><i className="mi">add</i>Add rule</button>}
    </div>)}</div>;
}
