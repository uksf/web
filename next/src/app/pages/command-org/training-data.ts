import { useState } from 'react';
import { useRunning } from '../../../ui/use-running';
import { useCore } from '../../core-context';
import { isApiError, useSetApiData } from '../../query';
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
    const { api, messages } = useCore();
    const setData = useSetApiData();
    const showError = useShowError();
    const [pending, setPending] = useState(false);
    const { track, running } = useRunning();
    const send = <T>(path: string, request: () => Promise<T>, done?: () => void) => {
        setPending(true);
        request().then(next => { setData<T>(path, () => next); done?.(); }, showError).finally(() => setPending(false));
    };
    const assignRequest = (trainingId: string, categoryId: string | null) => api.request<Training[]>('PUT', `/trainings/${trainingId}/category`, { categoryId });
    return {
        pending,
        deleting: (category: TrainingCategory) => running(category.id),
        addCategory: (name: string, done: () => void) => send(categoriesPath, () => api.request<TrainingCategory[]>('POST', categoriesPath, { name }), done),
        renameCategory: (category: TrainingCategory, name: string, done: () => void) => send(categoriesPath, () => api.request<TrainingCategory[]>('PATCH', `${categoriesPath}/${category.id}`, { name }), done),
        deleteCategory: (category: TrainingCategory, done: () => void) => send(categoriesPath, () => track(category.id, (async () => {
            const next = await api.request<TrainingCategory[]>('DELETE', `${categoriesPath}/${category.id}`);
            const trainings = await api.request<Training[]>('GET', trainingsPath);
            setData<Training[]>(trainingsPath, () => trainings);
            return next;
        })()), done),
        assign: (training: Training, categoryId: string | null) => send(trainingsPath, () => assignRequest(training.id, categoryId)),
        addTraining: (draft: TrainingDraft, categoryId: string | null, done: () => void) => {
            setPending(true);
            let created = false;
            void (async () => {
                try {
                    await api.request('POST', trainingsPath, draft);
                    created = true;
                    const list = await api.request<Training[]>('GET', trainingsPath);
                    setData<Training[]>(trainingsPath, () => list);
                    const training = list.find(item => item.name === draft.name);
                    if (!training) throw new Error('Created training was not found in the refreshed list');
                    if (categoryId) {
                        const updated = await assignRequest(training.id, categoryId);
                        setData<Training[]>(trainingsPath, () => updated);
                    }
                    done();
                } catch (error) {
                    if (!created) showError(error);
                    else {
                        done();
                        const reason = isApiError(error) && error.error ? error.error : error instanceof Error ? error.message : 'Request failed';
                        messages.failed(`${draft.name} was created, but its list or category could not be updated: ${reason}. Refresh before retrying.`);
                    }
                } finally { setPending(false); }
            })();
        }
    };
}
