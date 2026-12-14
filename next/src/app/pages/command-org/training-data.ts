import { useState } from 'react';
import { useCore } from '../../core-context';
import { useSetApiData } from '../../query';
import { useShowError } from './data';
import type { TrainingDraft } from './training-form';
import type { Training, TrainingCategory } from './types';

export const trainingsPath = '/trainings';
export const categoriesPath = '/training-categories';

export type TrainingGroup = { category: TrainingCategory | null; trainings: Training[] };

export function groupTrainings(trainings: Training[], categories: TrainingCategory[]): TrainingGroup[] {
    const known = new Set(categories.map(category => category.id));
    const loose = trainings.filter(training => !training.categoryId || !known.has(training.categoryId));
    const groups = categories.map(category => ({ category, trainings: trainings.filter(training => training.categoryId === category.id) }));
    return loose.length ? [...groups, { category: null, trainings: loose }] : groups;
}

export function useTrainingWrites() {
    const { api } = useCore();
    const setData = useSetApiData();
    const showError = useShowError();
    const [pending, setPending] = useState(false);
    const send = <T>(path: string, request: () => Promise<T>, done?: () => void) => {
        setPending(true);
        request().then(next => { setData<T>(path, () => next); done?.(); }, showError).finally(() => setPending(false));
    };
    const assignRequest = (trainingId: string, categoryId: string | null) => api.request<Training[]>('PUT', `/trainings/${trainingId}/category`, { categoryId });
    return {
        pending,
        addCategory: (name: string, done: () => void) => send(categoriesPath, () => api.request<TrainingCategory[]>('POST', categoriesPath, { name }), done),
        renameCategory: (category: TrainingCategory, name: string, done: () => void) => send(categoriesPath, () => api.request<TrainingCategory[]>('PATCH', `${categoriesPath}/${category.id}`, { name }), done),
        deleteCategory: (category: TrainingCategory, done: () => void) => send(categoriesPath, async () => {
            const next = await api.request<TrainingCategory[]>('DELETE', `${categoriesPath}/${category.id}`);
            const trainings = await api.request<Training[]>('GET', trainingsPath);
            setData<Training[]>(trainingsPath, () => trainings);
            return next;
        }, done),
        assign: (training: Training, categoryId: string | null) => send(trainingsPath, () => assignRequest(training.id, categoryId)),
        addTraining: (draft: TrainingDraft, categoryId: string | null, done: () => void) => send(trainingsPath, async () => {
            await api.request('POST', trainingsPath, draft);
            const list = await api.request<Training[]>('GET', trainingsPath);
            const created = list.find(training => training.name === draft.name);
            return categoryId && created ? assignRequest(created.id, categoryId) : list;
        }, done)
    };
}
