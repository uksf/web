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
    const { track, running, any } = useRunning();
    const send = <T>(key: string, path: string, request: Promise<T>): Promise<boolean> => track(key, request.then(next => { setData<T>(path, () => next); return true; }, error => { showError(error); return false; }));
    const assignRequest = (trainingId: string, categoryId: string | null) => api.request<Training[]>('PUT', `/trainings/${trainingId}/category`, { categoryId });
    return {
        pending: any(),
        deleting: (category: TrainingCategory) => running(category.id),
        addCategory: (name: string) => send('add', categoriesPath, api.request<TrainingCategory[]>('POST', categoriesPath, { name })),
        renameCategory: (category: TrainingCategory, name: string) => send(`rename:${category.id}`, categoriesPath, api.request<TrainingCategory[]>('PATCH', `${categoriesPath}/${category.id}`, { name })),
        deleteCategory: (category: TrainingCategory) => send(category.id, categoriesPath, (async () => {
            const next = await api.request<TrainingCategory[]>('DELETE', `${categoriesPath}/${category.id}`);
            const trainings = await api.request<Training[]>('GET', trainingsPath);
            setData<Training[]>(trainingsPath, () => trainings);
            return next;
        })()),
        assign: (training: Training, categoryId: string | null) => send(`assign:${training.id}`, trainingsPath, assignRequest(training.id, categoryId)),
        addTraining: (draft: TrainingDraft, categoryId: string | null): Promise<boolean> => {
            let created = false;
            return track('training', (async () => {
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
                } catch (error) {
                    if (!created) showError(error);
                    else {
                        const reason = isApiError(error) && error.error ? error.error : error instanceof Error ? error.message : 'Request failed';
                        messages.failed(`${draft.name} was created, but its list or category could not be updated: ${reason}. Refresh before retrying.`);
                    }
                }
                return created;
            })());
        }
    };
}
