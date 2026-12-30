import { useState, type FormEvent } from 'react';
import { Button } from '../../../ui/button';

export function CategoryForm({ initial = '', label, pending, spin, onSubmit, onCancel }: { initial?: string; label: string; pending: boolean; spin: boolean; onSubmit: (name: string) => void; onCancel: () => void }) {
    const [name, setName] = useState(initial);
    const valid = Boolean(name.trim()) && name.trim() !== initial;
    const submit = (event: FormEvent) => { event.preventDefault(); if (valid && !pending) onSubmit(name.trim()); };
    return <form className="bh cfm" aria-label={label} onSubmit={submit} onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}>
        <span className={`ki on${name ? '' : ' ph'}`}><span><input aria-label="Category name" placeholder="Category name" value={name} autoFocus onChange={event => setName(event.target.value)} /></span></span>
        <span style={{ flex: 1 }} />
        <span className="ac wd"><Button busy={pending} spin={spin} type="submit" disabled={!valid}>{initial ? 'Save' : 'Add'}</Button><Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button></span>
    </form>;
}
