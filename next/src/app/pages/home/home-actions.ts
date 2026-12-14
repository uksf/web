import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';

type Review = { id: string; state: number };
type CommandRequests = { myRequests: { reviews: Review[] }[] };
type ActiveApplication = { account: { application?: { recruiter?: string } } };

export type ActionCounts = { loading: boolean; requests: number; applications: number };
export type FundingMonth = { raisedPence: number; targetPence: number; percentage: number; payerCount: number; daysLeft: number; monthName: string; donateUrl: string };

const pendingReview = 2;

export function useActionCounts(accountId: string, command: boolean, recruiter: boolean): ActionCounts {
    const requests = useApiQuery<CommandRequests>(command ? '/commandrequests' : null, { staleTime: 0 });
    const applications = useApiQuery<ActiveApplication[]>(recruiter ? '/recruitment/applications/active' : null, { staleTime: 0 });
    useHub(command ? 'commandRequests' : null, { ReceiveRequestUpdate: () => void requests.refetch() }, () => void requests.refetch());
    return {
        loading: (command && requests.isPending) || (recruiter && applications.isPending),
        requests: (requests.data?.myRequests ?? []).filter(request => request.reviews.some(review => review.id === accountId && review.state === pendingReview)).length,
        applications: (applications.data ?? []).filter(application => application.account.application?.recruiter === accountId).length
    };
}

export function useFunding() {
    return useApiQuery<FundingMonth>('/funding');
}
