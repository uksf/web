import { useState, type FormEvent } from 'react';

export type TrainingDraft = { name: string; shortName: string; teamspeak: string };

export function CommandOrgTrainingForm({ fixture, columns, onSubmit }: { fixture: TrainingDraft; columns: string; onSubmit: (draft: TrainingDraft) => void }) {
    const [draft, setDraft] = useState(fixture);
    const change = (key: keyof TrainingDraft, value: string) => setDraft({ ...draft, [key]: value });
    const submit = (event: FormEvent) => { event.preventDefault(); onSubmit(draft); };
    return <form className="kr add top" style={{ gridTemplateColumns: columns }} onSubmit={submit}><span className="ki on"><span><input aria-label="Training" value={draft.name} onChange={event => change('name', event.target.value)} /></span></span><span className="ki"><span><input aria-label="Short name" value={draft.shortName} onChange={event => change('shortName', event.target.value)} /></span></span><span className="kib"><span className="ki bad"><span><input aria-label="TeamSpeak" aria-invalid="true" aria-describedby="command-org-training-error" value={draft.teamspeak} onChange={event => change('teamspeak', event.target.value)} /></span></span><span id="command-org-training-error" className="ferr"><i className="mi">error_outline</i>ID already in use</span></span><span className="ac wd ctl"><button type="submit" className="sbg">Add</button><a href="/command/training" className="sbc">Cancel</a></span></form>;
}
