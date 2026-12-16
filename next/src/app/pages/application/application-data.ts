import type { Account } from '../../../core/auth';
import type { ApiClient } from '../../../core/api';

export const applicationStates = { accepted: 0, rejected: 1, waiting: 2 } as const;
export const membershipStates = { unconfirmed: 0, confirmed: 1, member: 2 } as const;
export const teamspeakUrl = 'ts3server://uk-sf.co.uk';
export const discordUrl = 'http://discord.uk-sf.co.uk';
export const discordInviteUrl = 'https://discord.uk-sf.co.uk';

export type ApplicationRecord = { state: number; applicationCommentThread?: string; recruiter?: string; dateCreated?: string; dateAccepted?: string };

export type ApplicantAccount = Account & {
    email: string;
    firstname: string;
    lastname: string;
    dob?: string;
    nation?: string;
    application?: ApplicationRecord | null;
    teamspeakIdentities?: number[] | null;
    steamname?: string | null;
    discordId?: string | null;
    armaExperience?: string | null;
    unitsExperience?: string | null;
    background?: string | null;
    militaryExperience?: boolean;
    rolePreferences?: string[] | null;
    reference?: string | null;
};

export type Step = 'information' | 'identity' | 'email' | 'communications' | 'details' | 'result';
export type Platform = 'teamspeak' | 'steam' | 'discord';

export function applicant(account: Account): ApplicantAccount {
    return account as ApplicantAccount;
}

export function connected(account: ApplicantAccount): boolean {
    return !!account.teamspeakIdentities?.length && !!account.steamname && !!account.discordId;
}

export function derivedStep(account: ApplicantAccount): Step {
    const application = account.application;
    if (application && application.state !== applicationStates.waiting) return 'result';
    if (account.membershipState !== membershipStates.unconfirmed && account.membershipState !== membershipStates.confirmed) return 'result';
    if (account.membershipState === membershipStates.unconfirmed) return 'email';
    if (account.membershipState === membershipStates.confirmed && !connected(account)) return 'communications';
    if (connected(account) && application?.state !== applicationStates.waiting) return 'details';
    return 'result';
}

export function nextPlatform(account: ApplicantAccount): Platform | null {
    if (!account.teamspeakIdentities?.length) return 'teamspeak';
    if (!account.steamname) return 'steam';
    if (!account.discordId) return 'discord';
    return null;
}

export function candidateName(account: ApplicantAccount): string {
    return `Cdt.${account.lastname}.${account.firstname?.[0] ?? '?'}`;
}

export const visitorKey = 'uksf_visitor_id';

export function trackEvent(api: ApiClient, event: string, value?: number): void {
    let visitorId = window.localStorage.getItem(visitorKey);
    if (!visitorId) {
        visitorId = crypto.randomUUID();
        window.localStorage.setItem(visitorKey, visitorId);
    }
    api.request('POST', '/application/analytics/event', { visitorId, event, value }).catch(() => undefined);
}

export function failure(error: unknown, fallback: string): string {
    return typeof error === 'object' && error !== null && 'error' in error && typeof error.error === 'string' && error.error ? error.error : fallback;
}

export function formatDate(value: string | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}
