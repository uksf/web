import { useEffect, useRef } from 'react';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';

export type OnlineUser = { displayName: string };
export type OnlineAccounts = { commanders?: OnlineUser[]; recruiters?: OnlineUser[]; members?: OnlineUser[]; guests?: OnlineUser[] };
export type InstagramImage = { id: string; permalink?: string; base64?: string; media_url?: string };
export type DiscordOnline = { available: boolean; onlineCount: number | null };
export type Application = { state: number; dateCreated?: string };

export const applicationStates = { accepted: 0, rejected: 1, waiting: 2 } as const;
export const teamspeakUrl = 'ts3server://uk-sf.co.uk';
export const discordUrl = 'https://discord.uk-sf.co.uk';

export function teamspeakGroups(data: OnlineAccounts | undefined): { title: string; names: string[] }[] {
    if (!data) return [];
    return ([['Command Staff', data.commanders], ['Recruitment Staff', data.recruiters], ['Members', data.members], ['Guests', data.guests]] as const)
        .filter(([, users]) => users && users.length > 0)
        .map(([title, users]) => ({ title, names: users!.map(user => user.displayName) }));
}

export function onlineCount(data: OnlineAccounts | undefined): number {
    return teamspeakGroups(data).reduce((total, group) => total + group.names.length, 0);
}

export function useTeamspeakOnline() {
    const query = useApiQuery<OnlineAccounts>('/teamspeak/onlineAccounts', { staleTime: 0 });
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const refetch = () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void query.refetch(), 500);
    };
    useEffect(() => () => clearTimeout(timer.current), []);
    useHub('teamspeakClients', { ReceiveClients: refetch }, refetch);
    return query;
}

export function useInstagram() {
    return useApiQuery<InstagramImage[]>('/instagram');
}

export function useDiscordOnline() {
    return useApiQuery<DiscordOnline>('/discord/online');
}
