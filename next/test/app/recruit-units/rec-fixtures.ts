const thread = (id: string) => ({ applicationCommentThread: `${id}-chat`, recruiterCommentThread: `${id}-sr1` });

export const recruiterIds = { hartley: 'member-1', thackeray: 'r-thackeray', okafor: 'r-okafor' };

const account = (id: string, firstname: string, lastname: string, email: string, recruiter: string, dateCreated: string, extra: Record<string, unknown> = {}) => ({
    id, firstname, lastname, email, membershipState: 1, nation: 'GBR', dob: '1998-03-12T00:00:00Z', reference: 'Reddit', militaryExperience: false,
    background: 'Played milsim for three years with a smaller group. Looking for a unit with more structure.',
    armaExperience: 'About 1,200 hours', unitsExperience: 'Task Force Hollow (disbanded 2025)', rolePreferences: ['Aviation', 'NCO'],
    application: { state: 2, dateCreated, dateAccepted: '0001-01-01T00:00:00Z', recruiter, ...thread(id) }, ...extra
});

const active = (id: string, first: string, last: string, email: string, recruiter: string, recruiterName: string, created: string, daysProcessing: number, processingDifference: number) => ({
    account: account(id, first, last, email, recruiter, created), steamProfile: `https://steamcommunity.com/profiles/${id}`, daysProcessing, processingDifference, recruiter: recruiterName
});

export const activeApplications = [
    active('doyle', 'Liam', 'Doyle', 'l.doyle@example.com', recruiterIds.hartley, 'SqnLdr.Hartley.J', '2026-12-05T10:00:00Z', 4, 0),
    active('tom', 'Tom', 'Mercer', 'tom.mercer@example.com', recruiterIds.thackeray, 'Sgt.Thackeray.B', '2026-12-06T10:00:00Z', 3, -1.5),
    active('kerr', 'Aiden', 'Kerr', 'akerr@example.com', recruiterIds.okafor, 'Cpl.Okafor.N', '2026-11-28T10:00:00Z', 11, 6.5),
    active('haddad', 'Samir', 'Haddad', 'samir.h@example.com', recruiterIds.okafor, 'Cpl.Okafor.N', '2026-11-21T10:00:00Z', 18, 13.5)
];

const completed = (id: string, name: string, recruiter: string, created: string, state: number, decided: string, daysProcessed: number, membershipState = 2) => ({
    account: { ...account(id, name, name, `${id}@example.com`, recruiterIds.thackeray, created), membershipState, application: { state, dateCreated: created, dateAccepted: decided, recruiter: recruiterIds.thackeray, ...thread(id) } },
    displayName: name, daysProcessed, recruiter
});

export const completedApplications = [
    completed('zach', 'Quarry.Z', 'Sgt.Thackeray.B', '2026-11-24T10:00:00Z', 0, '2026-11-27T10:00:00Z', 3),
    completed('leo', 'Harwood.L', 'Sgt.Thackeray.B', '2026-11-17T10:00:00Z', 1, '2026-11-18T10:00:00Z', 1),
    completed('prentice', 'Prentice.V', 'Cpl.Okafor.N', '2026-11-06T10:00:00Z', 0, '2026-11-08T10:00:00Z', 2),
    completed('lusk', 'Lusk.M', 'Sgt.Thackeray.B', '2026-11-01T10:00:00Z', 1, '2026-11-12T10:00:00Z', 11),
    completed('haldane', 'Haldane.I', 'Cpl.Okafor.N', '2026-10-24T10:00:00Z', 0, '2026-10-25T10:00:00Z', 1),
    completed('corbett', 'Corbett.F', 'SqnLdr.Hartley.J', '2026-10-15T10:00:00Z', 0, '2026-10-17T10:00:00Z', 2, 3),
    completed('ibbotson', 'Ibbotson.R', 'SqnLdr.Hartley.J', '2026-10-03T10:00:00Z', 0, '2026-10-07T10:00:00Z', 4),
    completed('nash', 'Nash.D', 'Cpl.Okafor.N', '2026-09-25T10:00:00Z', 1, '2026-09-26T10:00:00Z', 1),
    completed('gallagher', 'Gallagher.S', 'Sgt.Thackeray.B', '2026-09-12T10:00:00Z', 0, '2026-09-15T10:00:00Z', 3),
    completed('teague', 'Teague.W', 'Sgt.Thackeray.B', '2026-08-31T10:00:00Z', 1, '2026-09-21T10:00:00Z', 21)
];

export const recruiters = [
    { id: recruiterIds.thackeray, name: 'Sgt.Thackeray.B', active: true },
    { id: recruiterIds.okafor, name: 'Cpl.Okafor.N', active: true },
    { id: recruiterIds.hartley, name: 'SqnLdr.Hartley.J', active: false }
];

const settings = (sr1Enabled: boolean) => ({ notificationsEmail: true, notificationsTeamspeak: true, sr1Enabled });
const stat = (accepted: string, rejected: string, average: string) => [{ fieldName: 'Accepted', fieldValue: accepted }, { fieldName: 'Rejected', fieldValue: rejected }, { fieldName: 'Average processing', fieldValue: average }];

export const stats = {
    activity: [
        { account: { id: recruiterIds.thackeray, settings: settings(true) }, name: 'Sgt.Thackeray.B', active: 1, accepted: 41, rejected: 22 },
        { account: { id: recruiterIds.okafor, settings: settings(true) }, name: 'Cpl.Okafor.N', active: 2, accepted: 37, rejected: 12 },
        { account: { id: recruiterIds.hartley, settings: settings(false) }, name: 'SqnLdr.Hartley.J', active: 1, accepted: 18, rejected: 9 }
    ],
    yourStats: { lastMonth: stat('3', '1', '2.3 days'), overall: stat('18', '9', '2.8 days') },
    sr1Stats: { lastMonth: stat('7', '4', '3.1 days'), overall: stat('96', '43', '3.4 days') }
};

export const funnel = {
    lastMonth: { stages: { infoPageViews: 412, infoPageNext: 96, accountCreated: 41, emailConfirmed: 35, commsLinked: 22, applicationSubmitted: 18 }, avgDuration: { overall: 72, bounced: 38, proceeded: 185 } },
    total: { stages: { infoPageViews: 5120, infoPageNext: 1210, accountCreated: 530, emailConfirmed: 470, commsLinked: 300, applicationSubmitted: 214 }, avgDuration: { overall: 80, bounced: 41, proceeded: 190 } }
};

export const meSettings = settings(false);

const detail = (base: ReturnType<typeof account>, extra: Record<string, unknown>) => ({
    account: base, displayName: `Rct.${base.lastname}.${base.firstname[0]}`, age: { years: 28, months: 8 }, acceptableAge: 16, daysProcessing: 3, daysProcessed: 0,
    nextCandidateOp: 'Sat 12 Dec', averageProcessingTime: 4.5, steamProfile: `https://steamcommunity.com/profiles/${base.id}`, recruiter: 'Sgt.Thackeray.B', recruiterId: recruiterIds.thackeray, ...extra
});

export const details: Record<string, ReturnType<typeof detail>> = {
    tom: detail(account('tom', 'Tom', 'Mercer', 'tom.mercer@example.com', recruiterIds.thackeray, '2026-12-06T10:00:00Z'), {}),
    zach: detail({ ...account('zach', 'Zach', 'Quarry', 'z.quarry@example.com', recruiterIds.thackeray, '2026-11-24T10:00:00Z', { reference: 'A friend', dob: '2001-07-02T00:00:00Z' }), membershipState: 2, application: { state: 0, dateCreated: '2026-11-24T10:00:00Z', dateAccepted: '2026-11-27T10:00:00Z', recruiter: recruiterIds.thackeray, ...thread('zach') } }, { age: { years: 25, months: 5 }, daysProcessed: 3 }),
    leo: detail({ ...account('leo', 'Leo', 'Harwood', 'leo.harwood@example.com', recruiterIds.thackeray, '2026-11-17T10:00:00Z', { reference: 'YouTube', dob: '2000-01-30T00:00:00Z' }), membershipState: 1, application: { state: 1, dateCreated: '2026-11-17T10:00:00Z', dateAccepted: '2026-11-18T10:00:00Z', recruiter: recruiterIds.thackeray, ...thread('leo') } }, { age: { years: 26, months: 10 }, daysProcessed: 1 }),
    young: detail(account('young', 'Sam', 'Young', 'sam.young@example.com', recruiterIds.thackeray, '2026-12-06T10:00:00Z'), { age: { years: 14, months: 2 } })
};

export const comments: Record<string, { id: string; author: string; content: string; displayName: string; timestamp: string }[]> = {
    'tom-chat': [
        { id: 'c2', author: 'tom', content: 'Yes, I can make Saturday. Modpack is installed.', displayName: 'Rct.Mercer.T', timestamp: '2026-12-06T12:30:00Z' },
        { id: 'c1', author: recruiterIds.thackeray, content: 'Hi Tom, welcome. Are you free for a candidate op this Saturday at 19:30 UK time?', displayName: 'Sgt.Thackeray.B', timestamp: '2026-12-06T12:00:00Z' }
    ],
    'tom-sr1': [
        { id: 's2', author: recruiterIds.okafor, content: 'Steam profile checks out.', displayName: 'Cpl.Okafor.N', timestamp: '2026-12-07T09:00:00Z' },
        { id: 's1', author: 'member-1', content: 'Taking a look at his history now.', displayName: 'SqnLdr.Hartley.J', timestamp: '2026-12-07T08:00:00Z' }
    ]
};
