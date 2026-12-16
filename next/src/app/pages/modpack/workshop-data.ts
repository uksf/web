import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery, useSetApiData } from '../../query';
import type { WorkshopMod } from './workshop-model';

export const workshopPath = '/workshop';
export const updatedDatesPath = '/workshop/updatedDates';
const pollInterval = 300_000;

export function replaceMod(mods: WorkshopMod[] | undefined, mod: WorkshopMod): WorkshopMod[] {
    const list = mods ?? [];
    return list.some(item => item.id === mod.id) ? list.map(item => item.id === mod.id ? mod : item) : [...list, mod];
}

export function useWorkshop() {
    const { api } = useCore();
    const query = useApiQuery<WorkshopMod[]>(workshopPath, { staleTime: 0 });
    const dates = useApiQuery<{ steamId: string; updatedDate: string }[]>(updatedDatesPath, { refetchInterval: pollInterval, staleTime: pollInterval });
    const setData = useSetApiData();
    const reloadMod = (id: string) => api.request<WorkshopMod>('GET', `${workshopPath}/${id}`).then(
        mod => setData<WorkshopMod[]>(workshopPath, current => replaceMod(current, mod)),
        () => void query.refetch()
    );
    useHub('modpack', {
        ReceiveWorkshopModAdded: () => void query.refetch(),
        ReceiveWorkshopModUpdate: (...args: unknown[]) => void reloadMod(String(args[0]))
    }, () => void query.refetch());
    const byId = new Map((dates.data ?? []).map(item => [item.steamId, item.updatedDate]));
    const datesFailed = dates.isError;
    const mods = query.data?.map(mod => ({ ...mod, updatedDate: datesFailed ? undefined : byId.get(mod.steamId) ?? mod.updatedDate }));
    const markUpdating = (mod: WorkshopMod) => setData<WorkshopMod[]>(workshopPath, current => replaceMod(current, { ...mod, status: 'Updating' }));
    return { query, dates, mods, datesFailed, reloadMod, markUpdating };
}
