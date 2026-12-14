import { useQueryClient } from '@tanstack/react-query';
import { apiKey, useApiQuery } from '../../query';

export const rootFolder = '000000000000000000000000';

export type DocumentPermission = { members: string[]; units: string[]; rank: string; expandToSubUnits: boolean };
export type DocumentPermissions = { viewers: DocumentPermission; collaborators: DocumentPermission };
export type DocumentMetadata = { id: string; folder: string; name: string; fullPath?: string; created?: string; lastUpdated: string; creator?: string; owner: string; permissions: DocumentPermissions; inheritedPermissions: DocumentPermissions; effectivePermissions?: DocumentPermissions; canWrite: boolean };
export type FolderMetadata = { id: string; parent: string; name: string; fullPath?: string; owner: string; permissions: DocumentPermissions; inheritedPermissions: DocumentPermissions; effectivePermissions: DocumentPermissions; documents: DocumentMetadata[]; canWrite: boolean };
export type DocumentContent = { text: string; lastUpdated: string };
export type DocumentRequest = { name: string; owner: string; permissions: DocumentPermissions };
export type FolderRequest = DocumentRequest & { parent: string };

export type BoardPermissions = { units: string[]; members: string[]; expandToSubUnits: boolean };
export type BoardListItem = { id: string; name: string; color: string; memberCount: number };
export type BoardActivity = { userName: string; timestamp: string; description: string };
export type BoardCard = { id: string; title: string; detail: string; labels: string[]; assigneeId: string | null; assigneeName: string | null; createdBy: string; createdByName: string; createdAt: string; closedAt: string | null; order: number; commentThreadId: string | null; activity: BoardActivity[] };
export type BoardColumn = { key: number; name: string; cards: BoardCard[]; totalCards: number };
export type Board = { id: string; name: string; color: string; labels: string[]; permissions: BoardPermissions; members: { id: string; displayName: string }[]; columns: BoardColumn[] };
export type BoardRequest = { name: string; color: string; permissions: BoardPermissions };
export type CardRequest = { title: string; detail: string; labels: string[]; assigneeId: string | null };

export type Member = { id: string; displayName: string };
export type Unit = { id: string; name: string };
export type Rank = { id?: string; name: string };
export type Comment = { id: string; author: string; content: string; displayName: string; timestamp: string };

export const boardColours = ['#f44336', '#ff9800', '#ffc107', '#4caf50', '#2196f3', '#7b1fa2', '#009688', '#616161'];
export const columnColours = ['#9e9e9e', '#f44336', '#2196f3', '#ffc107', '#4caf50'];
export const doneColumn = 4;

export function labelColour(label: string): string {
    let hash = 0;
    for (const character of label) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return boardColours[hash % boardColours.length];
}

export function initials(name: string | null | undefined): string {
    if (!name) return '';
    const parts = name.split('.');
    const named = parts.length > 1 ? parts.slice(1).reverse() : name.split(' ');
    return named.map(part => part[0] ?? '').join('').slice(0, 2).toUpperCase();
}

export const foldersPath = '/docs/folders';
export const boardsPath = '/boards';
export const boardPath = (id: string) => `/boards/${id}`;
export const documentPath = (folder: string, document: string) => `/docs/folders/${folder}/documents/${document}`;

export function useFolders() {
    return useApiQuery<FolderMetadata[]>(foldersPath);
}

export function useBoards() {
    return useApiQuery<BoardListItem[]>(boardsPath);
}

export function useMembers() {
    return useApiQuery<Member[]>('/accounts/members');
}

export function useUnits() {
    return useApiQuery<Unit[]>('/units');
}

export function useRanks() {
    return useApiQuery<Rank[]>('/ranks');
}

export function useRefetch() {
    const client = useQueryClient();
    return (path: string) => client.invalidateQueries({ queryKey: apiKey(path) });
}
