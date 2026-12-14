export type Applicant = {
    id: string;
    name: string;
    first: string;
    recruiter: string;
    applied: string;
    processing: string;
    processingDifference: number;
    teamspeak: string | null;
    email: string;
};

export type HistoryRow = { name: string; recruiter: string; applied: string; state: 'ACCEPTED' | 'REJECTED'; memberState: 'MEMBER' | 'DISCHARGED'; decided: string; took: string; id: string };

export type Recruiter = { name: string; active: number; accepted: number; rejected: number; total: number; taking: boolean };

export const me = 'SqnLdr.Hartley.J';

export const applicants: Applicant[] = [
    { id: 'doyle', name: 'Liam Doyle', first: 'Liam', recruiter: 'SqnLdr.Hartley.J', applied: '5 Dec 2026', processing: '4 days', processingDifference: 0, teamspeak: 'Rct.Doyle.L', email: 'l.doyle@example.com' },
    { id: 'tom', name: 'Tom Mercer', first: 'Tom', recruiter: 'Sgt.Thackeray.B', applied: '6 Dec 2026', processing: '3 days', processingDifference: -1.5, teamspeak: 'Rct.Mercer.T', email: 'tom.mercer@example.com' },
    { id: 'kerr', name: 'Aiden Kerr', first: 'Aiden', recruiter: 'Cpl.Okafor.N', applied: '28 Nov 2026', processing: '11 days', processingDifference: 6.5, teamspeak: null, email: 'akerr@example.com' },
    { id: 'haddad', name: 'Samir Haddad', first: 'Samir', recruiter: 'Cpl.Okafor.N', applied: '21 Nov 2026', processing: '18 days', processingDifference: 13.5, teamspeak: null, email: 'samir.h@example.com' },
];

export const history: HistoryRow[] = [
    { name: 'Quarry.Z', recruiter: 'Sgt.Thackeray.B', applied: '24 Nov', state: 'ACCEPTED', memberState: 'MEMBER', decided: '27 Nov', took: '3 days', id: 'zach' },
    { name: 'Harwood.L', recruiter: 'Sgt.Thackeray.B', applied: '17 Nov', state: 'REJECTED', memberState: 'MEMBER', decided: '18 Nov', took: '1 day', id: 'leo' },
    { name: 'Prentice.V', recruiter: 'Cpl.Okafor.N', applied: '6 Nov', state: 'ACCEPTED', memberState: 'MEMBER', decided: '8 Nov', took: '2 days', id: 'zach' },
    { name: 'Lusk.M', recruiter: 'Sgt.Thackeray.B', applied: '1 Nov', state: 'REJECTED', memberState: 'MEMBER', decided: '12 Nov', took: '11 days', id: 'leo' },
    { name: 'Haldane.I', recruiter: 'Cpl.Okafor.N', applied: '24 Oct', state: 'ACCEPTED', memberState: 'MEMBER', decided: '25 Oct', took: '1 day', id: 'zach' },
    { name: 'Corbett.F', recruiter: 'SqnLdr.Hartley.J', applied: '15 Oct', state: 'ACCEPTED', memberState: 'DISCHARGED', decided: '17 Oct', took: '2 days', id: 'zach' },
    { name: 'Ibbotson.R', recruiter: 'SqnLdr.Hartley.J', applied: '3 Oct', state: 'ACCEPTED', memberState: 'MEMBER', decided: '7 Oct', took: '4 days', id: 'zach' },
    { name: 'Nash.D', recruiter: 'Cpl.Okafor.N', applied: '25 Sep', state: 'REJECTED', memberState: 'MEMBER', decided: '26 Sep', took: '1 day', id: 'leo' },
    { name: 'Gallagher.S', recruiter: 'Sgt.Thackeray.B', applied: '12 Sep', state: 'ACCEPTED', memberState: 'MEMBER', decided: '15 Sep', took: '3 days', id: 'zach' },
    { name: 'Teague.W', recruiter: 'Sgt.Thackeray.B', applied: '31 Aug', state: 'REJECTED', memberState: 'MEMBER', decided: '21 Sep', took: '21 days', id: 'leo' },
];

export const recruiters: Recruiter[] = [
    { name: 'Sgt.Thackeray.B', active: 1, accepted: 41, rejected: 22, total: 64, taking: true },
    { name: 'Cpl.Okafor.N', active: 2, accepted: 37, rejected: 12, total: 51, taking: true },
    { name: 'SqnLdr.Hartley.J', active: 1, accepted: 18, rejected: 9, total: 28, taking: false },
];

export const statistics = [['Accepted', '3', '7'], ['Rejected', '1', '4'], ['Average processing', '2.3 days', '3.1 days']];

export const funnel: [string, number, string | null, string][] = [
    ['Viewed the info page', 412, null, '100.0%'],
    ['Pressed Next', 96, '23%', '23.3%'],
    ['Created an account', 41, '10%', '10.0%'],
    ['Confirmed their email', 35, '8%', '8.5%'],
    ['Linked TeamSpeak and Discord', 22, '5%', '5.3%'],
    ['Submitted an application', 18, '4%', '4.4%'],
];

export const infoTimes = [['All visitors', '1m 12s'], ['Left without Next', '38s'], ['Pressed Next', '3m 05s']];

export const historyTotal = '1 – 15 of 214';

export function processingColour(difference: number) {
    if (difference < 0) return 'var(--ok-strong)';
    if (difference > 10) return 'var(--alert)';
    if (difference > 7) return 'var(--pending)';
    if (difference > 5) return 'var(--goldenrod)';
    return 'var(--dust)';
}

export function outcome(row: HistoryRow) {
    if (row.memberState === 'DISCHARGED') return { colour: 'var(--goldenrod)', icon: 'person_off', label: `Discharged ${row.decided}` };
    if (row.state === 'ACCEPTED') return { colour: 'var(--ok-strong)', icon: 'check_circle', label: `Accepted ${row.decided}` };
    return { colour: 'var(--alert)', icon: 'cancel', label: `Rejected ${row.decided}` };
}
