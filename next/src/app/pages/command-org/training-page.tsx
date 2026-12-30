import { useState } from 'react';
import { useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { CommandFrame } from './command-frame';
import { ConfirmDialog, holdersSummary } from './confirm-dialog';
import { holders, useCensus, useDelete, useShowError } from './data';
import { categoriesPath, groupTrainings, trainingsPath, useTrainingWrites } from './training-data';
import type { TrainingDraft } from './training-form';
import { TrainingPhone } from './training-phone';
import { TrainingTable, type CategoryEdit, type TrainingForm } from './training-table';
import type { Training, TrainingCategory } from './types';

export function TrainingPage() {
    const trainings = useApiQuery<Training[]>(trainingsPath);
    const categories = useApiQuery<TrainingCategory[]>(categoriesPath);
    return <CommandFrame><QueryView query={trainings} failed="Training did not load" size={{ width: 1000 }}>{list => <QueryView size={{ width: 1000 }} query={categories} failed="Training categories did not load">{groups => <TrainingList trainings={list} categories={groups} />}</QueryView>}</QueryView></CommandFrame>;
}

function TrainingList({ trainings, categories }: { trainings: Training[]; categories: TrainingCategory[] }) {
    const phone = usePhone();
    const census = useCensus();
    const setData = useSetApiData();
    const showError = useShowError();
    const writes = useTrainingWrites();
    const [form, setForm] = useState<TrainingForm | null>(null);
    const [categoryEdit, setCategoryEdit] = useState<CategoryEdit | null>(null);
    const [deleting, setDeleting] = useState<Training | null>(null);
    const [deletingCategory, setDeletingCategory] = useState<TrainingCategory | null>(null);
    const edit = useApiMutation<Training, Training[]>('PATCH', trainingsPath);
    const remove = useDelete<Training[]>(id => `${trainingsPath}/${id}`);
    const store = (next: Training[]) => setData<Training[]>(trainingsPath, () => next);
    const has = (training: Training) => (member: { trainings: Training[] }) => member.trainings.some(item => item.id === training.id);
    const count = (training: Training) => census.data?.data.filter(has(training)).length ?? 0;
    const groups = groupTrainings(trainings, categories);
    const pending = edit.isPending || writes.pending;
    const openForm = (next: TrainingForm | null) => { setCategoryEdit(null); setForm(next); };
    const openCategory = (next: CategoryEdit | null) => { setForm(null); setCategoryEdit(next); };
    const submit = (draft: TrainingDraft) => {
        if (form?.training) {
            edit.mutate({ ...form.training, ...draft }, { onSuccess: next => { store(next); setForm(null); }, onError: showError });
            return;
        }
        writes.addTraining(draft, form?.categoryId ?? null, () => setForm(null));
    };
    const submitCategory = (name: string) => {
        if (categoryEdit?.category) writes.renameCategory(categoryEdit.category, name, () => setCategoryEdit(null));
        else writes.addCategory(name, () => setCategoryEdit(null));
    };
    const confirmation = deleting ? (() => {
        const names = holders(census.data, has(deleting));
        return { title: `Delete ${deleting.name}?`, ...holdersSummary(names.length, 'training', 'It comes off their records'), members: names, action: 'Delete training' };
    })() : null;
    const closeDelete = (id: string) => setDeleting(current => current?.id === id ? null : current);
    const dialog = confirmation && deleting ? <ConfirmDialog confirmation={confirmation} pending={remove.isPending} spin={remove.isPending && remove.variables === deleting.id} census={census} onConfirm={() => remove.mutate(deleting.id, { onSuccess: next => { store(next); closeDelete(deleting.id); setForm(null); }, onError: error => { closeDelete(deleting.id); showError(error); } })} onClose={() => setDeleting(null)} /> : null;
    const inCategory = deletingCategory ? trainings.filter(training => training.categoryId === deletingCategory.id).map(training => training.name) : [];
    const categoryDialog = deletingCategory ? <ConfirmDialog confirmation={{ title: `Delete ${deletingCategory.name}?`, ...(inCategory.length ? { summary: `${inCategory.length} ${inCategory.length === 1 ? 'training is' : 'trainings are'} in this category`, detail: 'They move to No category' } : { summary: 'No training is in this category' }), members: inCategory, action: 'Delete category' }} pending={writes.pending} spin={writes.deleting(deletingCategory)} onConfirm={() => writes.deleteCategory(deletingCategory, () => setDeletingCategory(current => current?.id === deletingCategory.id ? null : current))} onClose={() => setDeletingCategory(null)} /> : null;

    if (phone) return <TrainingPhone groups={groups} categories={categories} count={count} form={form} pending={pending} onForm={setForm} onSubmit={submit} onAssign={writes.assign} onDelete={setDeleting} dialog={dialog} />;

    return <div className="k5" style={{ maxWidth: 1000 }} data-testid="training">
        <div className="bar"><button type="button" className="gd" onClick={() => openForm({})}><i className="mi">add</i>Add training</button><button type="button" className="gb" onClick={() => openCategory({})}><i className="mi">create_new_folder</i>Add category</button></div>
        <TrainingTable groups={groups} categories={categories} count={count} form={form} categoryEdit={categoryEdit} pending={pending} onForm={openForm} onSubmit={submit} onCategoryEdit={openCategory} onCategorySubmit={submitCategory} onCategoryDelete={setDeletingCategory} onAssign={writes.assign} onDelete={setDeleting} />
        {dialog}
        {categoryDialog}
    </div>;
}
