import { Fragment } from 'react';
import { Select } from '../../../ui/select';
import { CategoryForm } from './category-form';
import { barWidth } from './data';
import type { TrainingGroup } from './training-data';
import { emptyTraining, TrainingRowForm, type TrainingDraft } from './training-form';
import type { Training, TrainingCategory } from './types';

export type TrainingForm = { training?: Training; categoryId?: string | null };
export type CategoryEdit = { category?: TrainingCategory };

export const draftOf = (training: Training): TrainingDraft => ({ name: training.name, shortName: training.shortName ?? '', teamspeakGroup: training.teamspeakGroup ?? '' });

const columns = 'minmax(0,1.5fr) minmax(0,1fr) 110px 150px 96px';

export type TrainingTableProps = {
    groups: TrainingGroup[];
    categories: TrainingCategory[];
    count: (training: Training) => number;
    form: TrainingForm | null;
    categoryEdit: CategoryEdit | null;
    pending: boolean;
    spin: boolean;
    categorySpin: boolean;
    onForm: (form: TrainingForm | null) => void;
    onSubmit: (draft: TrainingDraft) => void;
    onCategoryEdit: (edit: CategoryEdit | null) => void;
    onCategorySubmit: (name: string) => void;
    onCategoryDelete: (category: TrainingCategory) => void;
    onAssign: (training: Training, categoryId: string | null) => void;
    onDelete: (training: Training) => void;
};

export function TrainingTable(props: TrainingTableProps) {
    const { groups, categories, count, form, categoryEdit, pending, spin, categorySpin, onForm, onSubmit, onCategoryEdit, onCategorySubmit, onCategoryDelete, onAssign, onDelete } = props;
    const most = Math.max(0, ...groups.flatMap(group => group.trainings.map(count)));
    const options = [{ value: '', label: 'No category' }, ...categories.map(category => ({ value: category.id, label: category.name }))];
    const adding = (categoryId: string | null) => form && !form.training && (form.categoryId ?? null) === categoryId ? <TrainingRowForm initial={emptyTraining} columns={columns} pending={pending} spin={spin} onSubmit={onSubmit} onCancel={() => onForm(null)} /> : null;
    const header = ({ category, trainings }: TrainingGroup) => {
        if (category && categoryEdit?.category?.id === category.id) return <CategoryForm initial={category.name} label={`Rename ${category.name}`} pending={pending} spin={categorySpin} onSubmit={onCategorySubmit} onCancel={() => onCategoryEdit(null)} />;
        const name = category?.name ?? 'No category';
        return <div className="bh">{name}<small>{trainings.length}</small><span style={{ flex: 1 }} />{category ? <span className="ac">
            <button className="icb" type="button" aria-label={`Add ${name} training`} onClick={() => onForm({ categoryId: category.id })} data-tip="Add"><i className="mi">add</i></button>
            <button className="icb" type="button" aria-label={`Rename ${name}`} onClick={() => onCategoryEdit({ category })} data-tip="Rename"><i className="mi">edit</i></button>
            <button type="button" className="del icb" aria-label={`Delete ${name} category`} onClick={() => onCategoryDelete(category)} data-tip="Delete"><i className="mi">delete_outline</i></button>
        </span> : null}</div>;
    };
    const row = (training: Training) => {
        if (form?.training?.id === training.id) return <TrainingRowForm key={training.id} initial={draftOf(training)} editing={training} columns={columns} pending={pending} spin={spin} onSubmit={onSubmit} onCancel={() => onForm(null)} />;
        const members = count(training);
        const width = barWidth(members, most);
        return <div className="kr" style={{ gridTemplateColumns: columns }} key={training.id} data-testid="training-row">
            <span className="nm">{training.name}</span>
            <span>{training.shortName}</span>
            {training.teamspeakGroup ? <span className="mo">{training.teamspeakGroup}</span> : <span className="ns">Not set</span>}
            <span className="mbar">{width ? <i style={{ width }} /> : null}<span className={`nr${members ? '' : ' n0'}`}>{members}</span></span>
            <span className="ac">
                <Select className="icb" tip="Category" label={`Category of ${training.name}`} value={training.categoryId ?? ''} options={options} onChange={value => { if (value !== (training.categoryId ?? '')) onAssign(training, value || null); }}><i className="mi">drive_file_move</i></Select>
                <button className="icb" type="button" aria-label={`Edit ${training.name}`} onClick={() => onForm({ training })} data-tip="Edit"><i className="mi">edit</i></button>
                <button type="button" className="del icb" aria-label={`Delete ${training.name}`} onClick={() => onDelete(training)} data-tip="Delete"><i className="mi">delete_outline</i></button>
            </span>
        </div>;
    };
    const empty = groups.every(group => !group.trainings.length) && !form && !categoryEdit;
    return <div className="pn kt scroll">
        <div className="kr kh" style={{ gridTemplateColumns: columns }}><span>Training</span><span>Short name</span><span>TeamSpeak</span><span className="nr">Members</span><span /></div>
        {categoryEdit && !categoryEdit.category ? <CategoryForm label="New category" pending={pending} spin={categorySpin} onSubmit={onCategorySubmit} onCancel={() => onCategoryEdit(null)} /> : null}
        {form && !form.training && !form.categoryId && !groups.some(group => !group.category) ? adding(null) : null}
        {empty ? <div className="m6empty">No training has been added yet</div> : null}
        {groups.map(group => <Fragment key={group.category?.id ?? 'none'}>{header(group)}{adding(group.category?.id ?? null)}{group.trainings.map(row)}</Fragment>)}
    </div>;
}
