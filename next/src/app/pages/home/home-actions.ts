import { useQueryClient } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { settleAccountWrite, useApiQuery } from '../../query';

type Review = { id: string; state: number };
type CommandRequests = { myRequests: { reviews: Review[] }[] };
type ActiveApplication = { account: { application?: { recruiter?: string } } };

export type ActionCounts = { loading: boolean; failed: boolean; requests: number; applications: number; retry: () => void };
export type FundingMonth = { raisedPence: number; targetPence: number; percentage: number; payerCount: number; daysLeft: number; monthName: string; donateUrl: string };

const pendingReview = 2;

export function useActionCounts(accountId: string, command: boolean, recruiter: boolean): ActionCounts {
    const client = useQueryClient();
    const { auth } = useCore();
    const requests = useApiQuery<CommandRequests>(command ? '/commandrequests' : null, { staleTime: 0 });
    const applications = useApiQuery<ActiveApplication[]>(recruiter ? '/recruitment/applications/active' : null, { staleTime: 0 });
    const refresh = () => { void settleAccountWrite(client, 'HUB', '/commandrequests').then(() => auth.refresh()); };
    useHub(command ? 'commandRequests' : null, { ReceiveRequestUpdate: refresh }, refresh);
    useHub(recruiter ? 'all' : null, { ReceiveAccountUpdate: () => void applications.refetch() }, () => void applications.refetch());
    const requestsFailed = command && requests.isError;
    const applicationsFailed = recruiter && applications.isError;
    return {
        loading: (command && requests.isPending) || (recruiter && applications.isPending),
        failed: requestsFailed || applicationsFailed,
        retry: () => {
            if (requestsFailed) void requests.refetch();
            if (applicationsFailed) void applications.refetch();
        },
        requests: (requests.data?.myRequests ?? []).filter(request => request.reviews.some(review => review.id === accountId && review.state === pendingReview)).length,
        applications: (applications.data ?? []).filter(application => application.account.application?.recruiter === accountId).length
    };
}

export function useFunding() {
    return useApiQuery<FundingMonth>('/funding');
}
