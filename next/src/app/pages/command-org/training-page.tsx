import { useState } from 'react';
import { useOwnedForm } from './use-owned-form';
import { useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { rows, words } from '../../skeleton';
import { QueryView } from '../../states';
import { CommandFrame } from './command-frame';
import { ConfirmDialog, holdersSummary } from './confirm-dialog';
import { holders, useCensus, useDelete, useShowError } from './data';
import { categoriesPath, groupTrainings, trainingsPath, useTrainingWrites } from './training-data';
import type { TrainingDraft } from './training-form';
import { TrainingPhone } from './training-phone';
import { TrainingTable, type CategoryEdit, type TrainingForm } from './training-table';
import type { Training, TrainingCategory } from './types';

const sampleCategories: TrainingCategory[] = rows(3, index => ({ id: `c${index}`, name: words(10, index) }));
const sampleTrainings: Training[] = rows(12, index => ({ id: String(index), name: words(16, index), shortName: words(5, index), categoryId: `c${index % 3}` }));

export function TrainingPage() {
    const trainings = useApiQuery<Training[]>(trainingsPath);
    const categories = useApiQuery<TrainingCategory[]>(categoriesPath);
    return <CommandFrame><QueryView query={trainings} failed="Training did not load" sample={sampleTrainings}>{list => <QueryView query={categories} failed="Training categories did not load" sample={sampleCategories}>{groups => <TrainingList trainings={list} categories={groups} />}</QueryView>}</QueryView></CommandFrame>;
}

function TrainingList({ trainings, categories }: { trainings: Training[]; categories: TrainingCategory[] }) {
    const phone = usePhone();
    const census = useCensus();
    const setData = useSetApiData();
    const showError = useShowError();
    const writes = useTrainingWrites();
    const owned = useOwnedForm<TrainingForm>(value => value.training?.id ?? `new:${value.categoryId ?? ''}`);
    const { value: form, show: setForm } = owned;
    const ownedCategory = useOwnedForm<CategoryEdit>(value => value.category?.id ?? 'new');
    const { value: categoryEdit, show: setCategoryEdit } = ownedCategory;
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
        const request = owned.begin();
        if (form?.training) {
            edit.mutate({ ...form.training, ...draft }, { onSuccess: next => { store(next); request.close(); }, onError: showError, onSettled: request.end });
            return;
        }
        void writes.addTraining(draft, form?.categoryId ?? null).then(added => { request.end(); if (added) request.close(); });
    };
    const submitCategory = (name: string) => {
        const request = ownedCategory.begin();
        const saved = categoryEdit?.category ? writes.renameCategory(categoryEdit.category, name) : writes.addCategory(name);
        void saved.then(ok => { request.end(); if (ok) request.close(); });
    };
    const confirmation = deleting ? (() => {
        const names = holders(census.data, has(deleting));
        return { title: `Delete ${deleting.name}?`, ...holdersSummary(names.length, 'training', 'It comes off their records'), members: names, action: 'Delete training' };
    })() : null;
    const closeDelete = (id: string) => setDeleting(current => current?.id === id ? null : current);
    const dialog = confirmation && deleting ? <ConfirmDialog confirmation={confirmation} pending={remove.isPending} spin={remove.isPending && remove.variables === deleting.id} census={census} onConfirm={() => remove.mutate(deleting.id, { onSuccess: next => { store(next); closeDelete(deleting.id); owned.closeWhere(value => value.training?.id === deleting.id); }, onError: error => { closeDelete(deleting.id); showError(error); } })} onClose={() => setDeleting(null)} /> : null;
    const inCategory = deletingCategory ? trainings.filter(training => training.categoryId === deletingCategory.id).map(training => training.name) : [];
    const categoryDialog = deletingCategory ? <ConfirmDialog confirmation={{ title: `Delete ${deletingCategory.name}?`, ...(inCategory.length ? { summary: `${inCategory.length} ${inCategory.length === 1 ? 'training is' : 'trainings are'} in this category`, detail: 'They move to No category' } : { summary: 'No training is in this category' }), members: inCategory, action: 'Delete category' }} pending={writes.pending} spin={writes.deleting(deletingCategory)} onConfirm={() => void writes.deleteCategory(deletingCategory).then(ok => { if (ok) setDeletingCategory(current => current?.id === deletingCategory.id ? null : current); })} onClose={() => setDeletingCategory(null)} /> : null;

    if (phone) return <TrainingPhone groups={groups} categories={categories} count={count} form={form} pending={pending} spin={owned.spin} onForm={setForm} onAmend={owned.amend} onSubmit={submit} onAssign={writes.assign} onDelete={setDeleting} dialog={dialog} />;

    return <div className="k5" style={{ maxWidth: 1000 }} data-testid="training">
        <div className="bar"><button type="button" className="gd" onClick={() => openForm({})}><i className="mi">add</i>Add training</button><button type="button" className="gb" onClick={() => openCategory({})}><i className="mi">create_new_folder</i>Add category</button></div>
        <TrainingTable groups={groups} categories={categories} count={count} form={form} categoryEdit={categoryEdit} pending={pending} spin={owned.spin} categorySpin={ownedCategory.spin} onForm={openForm} onSubmit={submit} onCategoryEdit={openCategory} onCategorySubmit={submitCategory} onCategoryDelete={setDeletingCategory} onAssign={writes.assign} onDelete={setDeleting} />
        {dialog}
        {categoryDialog}
    </div>;
}
