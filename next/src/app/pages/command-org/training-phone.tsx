import type { ReactNode } from 'react';
import { Select } from '../../../ui/select';
import type { TrainingGroup } from './training-data';
import { emptyTraining, TrainingSheet, type TrainingDraft } from './training-form';
import { draftOf, type TrainingForm } from './training-table';
import type { Training, TrainingCategory } from './types';

export function TrainingPhone({ groups, categories, count, form, pending, spin, onForm, onAmend, onSubmit, onAssign, onDelete, dialog }: { groups: TrainingGroup[]; categories: TrainingCategory[]; count: (training: Training) => number; form: TrainingForm | null; pending: boolean; spin: boolean; onForm: (form: TrainingForm | null) => void; onAmend: (form: TrainingForm) => void; onSubmit: (draft: TrainingDraft) => void; onAssign: (training: Training, categoryId: string | null) => void; onDelete: (training: Training) => void; dialog: ReactNode }) {
    const editing = form?.training ? groups.flatMap(group => group.trainings).find(training => training.id === form.training!.id) ?? form.training : undefined;
    const options = [{ value: '', label: 'No category' }, ...categories.map(category => ({ value: category.id, label: category.name }))];
    const current = editing ? editing.categoryId ?? '' : form?.categoryId ?? '';
    const choose = (value: string) => { if (value === current) return; if (editing) onAssign(editing, value || null); else onAmend({ categoryId: value || null }); };
    const category = <div className="cf"><label htmlFor="training-category">Group</label><div className="inp2"><Select id="training-category" value={current} options={options} onChange={choose} className="val" /><span className="f" /><i className="mi">arrow_drop_down</i></div></div>;
    return <div className="r7" data-testid="training">
        <button type="button" className="gd" onClick={() => onForm({ categoryId: categories[0]?.id ?? null })}><i className="mi">add</i>Add training</button>
        <div className="pn r7l">{groups.map(group => <div key={group.category?.id ?? 'none'}>
            {categories.length ? <div className="r7g">{group.category?.name ?? 'No category'}</div> : null}
            {group.trainings.map(training => {
                const members = count(training);
                return <button type="button" className="r7r" key={training.id} onClick={() => onForm({ training })}><span><b>{training.name}</b><span className="ab">{`${training.shortName}${members ? ` · ${members} ${members === 1 ? 'member' : 'members'}` : ''}`}</span></span><i className="mi">chevron_right</i></button>;
            })}
        </div>)}</div>
        {form ? <TrainingSheet key={form.training?.id ?? 'new'} initial={editing ? draftOf(editing) : emptyTraining} editing={editing} subtitle={editing ? `${editing.shortName} · ${count(editing)} members` : undefined} pending={pending} spin={spin} onSubmit={onSubmit} onCancel={() => onForm(null)} onDelete={editing ? () => onDelete(editing) : undefined}>{category}</TrainingSheet> : null}
        {dialog}
    </div>;
}
