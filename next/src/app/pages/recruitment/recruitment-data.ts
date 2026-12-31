import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { rows, useInSkeleton, words } from '../../skeleton';
import { useCore } from '../../core-context';
import { apiKey } from '../../query';

export const ApplicationState = { Accepted: 0, Rejected: 1, Waiting: 2 } as const;
export type ApplicationStateValue = typeof ApplicationState[keyof typeof ApplicationState];
export const MembershipState = { Unconfirmed: 0, Confirmed: 1, Member: 2, Discharged: 3 } as const;

export type AccountSettings = { sr1Enabled: boolean; [key: string]: unknown };

export type ApplicationRecord = { state: ApplicationStateValue; dateCreated: string; dateAccepted: string; recruiter: string; applicationCommentThread: string; recruiterCommentThread: string };

export type ApplicantAccount = {
    id: string;
    firstname: string;
    lastname: string;
    email: string;
    membershipState: number;
    nation?: string;
    dob?: string;
    reference?: string;
    background?: string;
    armaExperience?: string;
    unitsExperience?: string;
    militaryExperience?: boolean;
    rolePreferences?: string[];
    application: ApplicationRecord;
};

export type ActiveApplication = { account: ApplicantAccount; steamProfile: string; daysProcessing: number; processingDifference: number; recruiter: string };
export type CompletedApplication = { account: ApplicantAccount; displayName: string; daysProcessed: number; recruiter: string };
export type Paged<T> = { data: T[]; totalCount: number };
export type Recruiter = { id: string; name: string; active: boolean };
export type Stat = { fieldName: string; fieldValue: string };
export type Stats = { lastMonth: Stat[]; overall: Stat[] };
export type Activity = { account: { id: string; settings: AccountSettings }; name: string; active: number; accepted: number; rejected: number };
export type StatsResponse = { activity: Activity[]; yourStats: Stats; sr1Stats: Stats };
export type FunnelData = { stages: { infoPageViews: number; infoPageNext: number; accountCreated: number; emailConfirmed: number; commsLinked: number; applicationSubmitted: number }; avgDuration: { overall: number; bounced: number; proceeded: number } };
export type FunnelResponse = { lastMonth: FunnelData; total: FunnelData };
export type OnlineState = { online: boolean; nickname: string };
export type DetailedApplication = { account: ApplicantAccount; displayName: string; age: { years: number; months: number }; acceptableAge: number; daysProcessing: number; daysProcessed: number; nextCandidateOp: string; averageProcessingTime: number; steamProfile: string; recruiter: string; recruiterId: string };

const sampleDate = '2020-01-01T00:00:00Z';
const sampleApplicant = (index: number): ApplicantAccount => ({
    id: String(index), firstname: words(6, index), lastname: words(8, index), email: words(18), membershipState: MembershipState.Confirmed, nation: '', dob: sampleDate, reference: words(10), background: words(60), armaExperience: words(60), unitsExperience: words(40), militaryExperience: false, rolePreferences: [words(6)],
    application: { state: ApplicationState.Waiting, dateCreated: sampleDate, dateAccepted: sampleDate, recruiter: '', applicationCommentThread: '', recruiterCommentThread: '' }
});

export const sampleApplications: ActiveApplication[] = rows(3, index => ({ account: sampleApplicant(index), steamProfile: '', daysProcessing: 1, processingDifference: 0, recruiter: words(10) }));
export const sampleApplication: DetailedApplication = { account: sampleApplicant(0), displayName: words(12), age: { years: 20, months: 1 }, acceptableAge: 16, daysProcessing: 1, daysProcessed: 1, nextCandidateOp: sampleDate, averageProcessingTime: 1, steamProfile: '', recruiter: words(10), recruiterId: '' };

export const paths = {
    active: '/recruitment/applications/active',
    recruiters: '/recruitment/recruiters',
    stats: '/recruitment/stats',
    funnel: '/application/analytics/funnel',
    application: (id: string) => `/recruitment/applications/${id}`,
    teamspeak: (id: string) => `/teamspeak/${id}/onlineUserDetails`,
    discord: (id: string) => `/discord/${id}/onlineUserDetails`
};

export function refreshRecruitment(client: QueryClient) {
    return client.invalidateQueries({ predicate: query => {
        const path = query.queryKey[0] === 'api' ? query.queryKey[1] : '';
        return typeof path === 'string' && (path.startsWith('/recruitment/applications/') || path === paths.stats || path.startsWith('/commentthread/canpost/'));
    } });
}

export function useOnline(path: string) {
    const { api } = useCore();
    return useQuery<OnlineState | null, ApiError>({ enabled: !useInSkeleton(), queryKey: apiKey(path), queryFn: async () => await api.request<OnlineState | undefined>('GET', path) ?? null });
}

export const useTeamspeak = (id: string) => useOnline(paths.teamspeak(id));

export function processingColour(difference: number): string {
    if (difference < 0) return 'var(--ok-strong)';
    if (difference > 10) return 'var(--alert)';
    if (difference > 7) return 'var(--pending)';
    if (difference > 5) return 'var(--goldenrod)';
    return 'var(--dust)';
}

export function historyOutcome(application: CompletedApplication) {
    const decided = shortDate(application.account.application.dateAccepted);
    const state = application.account.application.state;
    if (state !== ApplicationState.Waiting && application.account.membershipState === MembershipState.Discharged) return { colour: 'var(--goldenrod)', icon: 'person_off', label: 'Discharged' };
    if (state === ApplicationState.Accepted) return { colour: 'var(--ok-strong)', icon: 'check_circle', label: `Accepted ${decided}` };
    return { colour: 'var(--alert)', icon: 'cancel', label: `Rejected ${decided}` };
}

export const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const londonParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'numeric', year: 'numeric' });

function londonDate(value: string) {
    const parts = Object.fromEntries(londonParts.formatToParts(new Date(value)).map(part => [part.type, part.value]));
    return { day: Number(parts.day), month: months[Number(parts.month) - 1], year: parts.year };
}

export const shortDate = (value?: string) => value ? `${londonDate(value).day} ${londonDate(value).month}` : '';
export const mediumDate = (value?: string) => value ? `${shortDate(value)} ${londonDate(value).year}` : '';

export const fullName = (account: ApplicantAccount) => `${account.firstname} ${account.lastname}`;

export const buildQuery = (filter: string) => filter.replace(/( +)(and)( +)/gi, '&&').replace(/( +)(or)( +)/gi, '||');
