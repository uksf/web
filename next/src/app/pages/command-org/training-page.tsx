import { useState } from 'react';
import { useCore } from '../../core-context';
import { useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { CommandFrame } from './command-frame';
import { ConfirmDialog, holdersSummary } from './confirm-dialog';
import { barWidth, holders, useCensus, useDelete, useShowError } from './data';
import { emptyTraining, TrainingRowForm, TrainingSheet, type TrainingDraft } from './training-form';
import type { Training } from './types';

const columns = 'minmax(0,1.5fr) minmax(0,1fr) 110px 150px 64px';

export function TrainingPage() {
    const query = useApiQuery<Training[]>('/trainings');
    return <CommandFrame><QueryView query={query} failed="Training did not load">{trainings => <TrainingList trainings={trainings} />}</QueryView></CommandFrame>;
}

const draftOf = (training: Training): TrainingDraft => ({ name: training.name, shortName: training.shortName ?? '', teamspeakGroup: training.teamspeakGroup ?? '' });

function TrainingList({ trainings }: { trainings: Training[] }) {
    const phone = usePhone();
    const census = useCensus();
    const setData = useSetApiData();
    const showError = useShowError();
    const { api } = useCore();
    const [form, setForm] = useState<{ training?: Training } | null>(null);
    const [deleting, setDeleting] = useState<Training | null>(null);
    const add = useApiMutation<TrainingDraft>('POST', '/trainings');
    const edit = useApiMutation<Training, Training[]>('PATCH', '/trainings');
    const remove = useDelete<Training[]>(id => `/trainings/${id}`);
    const store = (next: Training[]) => setData<Training[]>('/trainings', () => next);
    const has = (training: Training) => (member: { trainings: Training[] }) => member.trainings.some(item => item.id === training.id);
    const count = (training: Training) => census.data?.data.filter(has(training)).length ?? 0;
    const most = Math.max(0, ...trainings.map(count));
    const pending = add.isPending || edit.isPending;
    const submit = (draft: TrainingDraft) => {
        if (form?.training) {
            edit.mutate({ ...form.training, ...draft }, { onSuccess: next => { store(next); setForm(null); }, onError: showError });
            return;
        }
        add.mutate(draft, {
            onSuccess: () => api.request<Training[]>('GET', '/trainings').then(next => { store(next); setForm(null); }, showError),
            onError: showError
        });
    };
    const confirmation = deleting ? (() => {
        const names = holders(census.data, has(deleting));
        return { title: `Delete ${deleting.name}?`, ...holdersSummary(names.length, 'training', 'It comes off their records'), members: names, action: 'Delete training' };
    })() : null;
    const dialog = confirmation && deleting ? <ConfirmDialog confirmation={confirmation} pending={remove.isPending} onConfirm={() => remove.mutate(deleting.id, { onSuccess: next => { store(next); setDeleting(null); setForm(null); }, onError: error => { setDeleting(null); showError(error); } })} onClose={() => setDeleting(null)} /> : null;

    if (phone) return <div className="r7" data-testid="training">
        <button type="button" className="gd" onClick={() => setForm({})}><i className="mi">add</i>Add training</button>
        <div className="pn r7l">{trainings.map(training => {
            const members = count(training);
            return <button type="button" className="r7r" key={training.id} onClick={() => setForm({ training })}><span><b>{training.name}</b><span className="ab">{`${training.shortName}${members ? ` · ${members} ${members === 1 ? 'member' : 'members'}` : ''}`}</span></span><i className="mi">chevron_right</i></button>;
        })}</div>
        {form ? <TrainingSheet key={form.training?.id ?? 'new'} initial={form.training ? draftOf(form.training) : emptyTraining} editing={form.training} subtitle={form.training ? `${form.training.shortName} · ${count(form.training)} members` : undefined} pending={pending} onSubmit={submit} onCancel={() => setForm(null)} onDelete={form.training ? () => setDeleting(form.training!) : undefined} /> : null}
        {dialog}
    </div>;

    return <div className="k5" style={{ maxWidth: 1000 }} data-testid="training">
        <div className="bar"><button type="button" className="gd" onClick={() => setForm({})}><i className="mi">add</i>Add training</button></div>
        <div className="pn kt scroll">
            <div className="kr kh" style={{ gridTemplateColumns: columns }}><span>Training</span><span>Short name</span><span>TeamSpeak</span><span className="nr">Members</span><span /></div>
            {form && !form.training ? <TrainingRowForm initial={emptyTraining} columns={columns} pending={pending} onSubmit={submit} onCancel={() => setForm(null)} /> : null}
            {trainings.length === 0 ? <div className="m6empty">No training has been added yet</div> : null}
            {trainings.map(training => {
                if (form?.training?.id === training.id) return <TrainingRowForm key={training.id} initial={draftOf(training)} editing={training} columns={columns} pending={pending} onSubmit={submit} onCancel={() => setForm(null)} />;
                const members = count(training);
                const width = barWidth(members, most);
                return <div className="kr" style={{ gridTemplateColumns: columns }} key={training.id} data-testid="training-row">
                    <span className="nm">{training.name}</span>
                    <span>{training.shortName}</span>
                    {training.teamspeakGroup ? <span className="mo">{training.teamspeakGroup}</span> : <span className="ns">Not set</span>}
                    <span className="mbar">{width ? <i style={{ width }} /> : null}<span className={`nr${members ? '' : ' n0'}`}>{members}</span></span>
                    <span className="ac"><button type="button" aria-label={`Edit ${training.name}`} onClick={() => setForm({ training })}><i className="mi">edit</i></button><button type="button" className="del" aria-label={`Delete ${training.name}`} onClick={() => setDeleting(training)}><i className="mi">delete_outline</i></button></span>
                </div>;
            })}
        </div>
        {dialog}
    </div>;
}
