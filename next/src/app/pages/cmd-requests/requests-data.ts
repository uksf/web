import { useQueryClient } from '@tanstack/react-query';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';

export const reviewState = { approved: 0, rejected: 1, pending: 2 } as const;

export type Review = { id: string; name: string; state: number };

export type CommandRequest = {
    id: string;
    type: string;
    value?: string;
    secondaryValue?: string;
    displayValue: string;
    displayFrom: string;
    displayRequester: string;
    displayRecipient: string;
    reason?: string;
    requester?: string;
    recipient?: string;
    dateCreated: string;
    reviews?: Record<string, number>;
};

export type RequestItem = { data: CommandRequest; displayReason: string; displayType: string; iconKey?: string; colorKey: string; canOverride: boolean; reviews: Review[] };

export type RequestsResponse = { myRequests: RequestItem[]; otherRequests: RequestItem[] };

export type HistoryItem = { data: CommandRequest; displayReason: string; displayType: string; colorKey: string; state: number | null; overridden: boolean; overriddenBy?: string; reviews: Review[] };

export type HistoryPage = { data: HistoryItem[]; totalCount: number };

export const requestsPath = '/commandrequests';

const typeStyles: Record<string, [label: string, icon: string, colour: string]> = {
    promotion: ['Promotion', 'stars', '#6fb87a'],
    demotion: ['Demotion', 'stars', '#d76b7c'],
    loa: ['LOA', 'event_busy', '#e8b540'],
    transfer: ['Transfer', 'swap_horiz', '#6498d4'],
    'aux-transfer': ['Auxiliary transfer', 'swap_horiz', '#6498d4'],
    'sec-transfer': ['Secondary transfer', 'swap_horiz', '#6498d4'],
    role: ['Role', 'assignment_ind', '#9b85c8'],
    cocp: ['Chain of command position', 'military_tech', '#b8966c'],
    'unit-removal': ['Unit removal', 'group_off', '#d76b7c'],
    discharge: ['Discharge', 'person_off', '#d04444'],
    reinstate: ['Reinstate', 'person_add', '#6fb87a'],
    'medic-attachment': ['Medic attachment', 'medical_services', '#4ab0b8']
};

export function typeStyle(colorKey: string, displayType: string): { label: string; icon: string; colour: string } {
    const [label, icon, colour] = typeStyles[colorKey] ?? [displayType, 'description', '#a39880'];
    return { label, icon, colour };
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const stampFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const shortFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const longDayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const stamp = (date: string) => stampFormat.format(new Date(date));
export const shortDate = (date: string) => shortFormat.format(new Date(date));
export const longDate = (date: string) => longDayFormat.format(new Date(date));

export function change(request: CommandRequest): [from: string, to: string] {
    if (request.type !== 'Loa') return [request.displayFrom || 'None', request.displayValue || 'None'];
    return [dayFormat.format(new Date(request.displayFrom)), dayFormat.format(new Date(request.displayValue))];
}

export const canReview = (request: RequestItem, accountId: string) => request.reviews.some(review => review.id === accountId && review.state === reviewState.pending);

export const canOverride = (request: RequestItem, accountId: string) => request.canOverride && request.reviews.some(review => review.id !== accountId);

export const reviewerName = (review: Review, accountId: string) => review.id === accountId ? 'You' : review.name;

export function useRequests() {
    const client = useQueryClient();
    const query = useApiQuery<RequestsResponse>(requestsPath);
    const refresh = () => void client.invalidateQueries({ predicate: query => {
        const [family, path] = query.queryKey;
        return family === 'api' && typeof path === 'string' && (path === requestsPath || path.startsWith(`${requestsPath}/history?`));
    } });
    useHub('commandRequests', { ReceiveRequestUpdate: refresh }, refresh);
    return { query, refresh };
}

export function historyPath(page: number, pageSize: number, filter: string): string {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    const query = filter.replace(/\p{Cc}/gu, '');
    if (query) params.set('query', query);
    return `${requestsPath}/history?${params}`;
}

export function joinNames(names: string[]): string {
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
}

export function historyResult(item: HistoryItem, accountId: string): { word: string; text: string; icon: string; colour: string } {
    if (item.state === null) return { word: 'Unknown', text: 'State unknown', icon: 'help_outline', colour: '#a39880' };
    if (item.overridden) {
        const word = item.state === reviewState.approved ? 'Approval overridden' : 'Rejection overridden';
        return { word: 'Overridden', text: `${word} by ${item.overriddenBy ?? 'unknown'}`, icon: 'gavel', colour: '#e0c27a' };
    }
    const approved = item.state === reviewState.approved;
    const names = item.reviews.filter(review => review.state === item.state).map(review => reviewerName(review, accountId));
    const word = approved ? 'Approved' : 'Rejected';
    return { word, text: names.length ? `${word} by ${joinNames(names)}` : word, icon: approved ? 'check_circle' : 'cancel', colour: approved ? '#8fc79a' : '#ef8a80' };
}

export function historyNames(item: HistoryItem, accountId: string): string {
    if (item.state === null) return '';
    if (item.overridden) return item.overriddenBy ?? '';
    return joinNames(item.reviews.filter(review => review.state === item.state).map(review => reviewerName(review, accountId)));
}
