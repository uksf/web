export type ApplicationState = 'WAITING' | 'ACCEPTED' | 'REJECTED';

export type Application = {
    id: string;
    name: string;
    first: string;
    state: ApplicationState;
    recruiter: string;
    teamspeak: string | null;
    email: string;
    applied: string;
    decided?: string;
    took?: string;
    processing?: string;
    processingDifference?: number;
    average: string;
    nextOp?: string;
    born: string;
    age: string;
    source: string;
    military: string;
    background: string;
    arma: string;
    previousUnits: string;
    roles: string[];
    recruiterChat: number;
    rejectNote: string;
    messages: { from: string; when: string; text: string }[];
};

const tom: Application = {
    id: 'tom', name: 'Tom Mercer', first: 'Tom', state: 'WAITING', recruiter: 'Sgt.Thackeray.B', teamspeak: 'Rct.Mercer.T', email: 'tom.mercer@example.com',
    applied: '6 Dec 2026', processing: '3 days', processingDifference: -1.5, average: '4.5 days', nextOp: 'Sat 12 Dec',
    born: '12 Mar 1998', age: '28 years 8 months', source: 'Reddit', military: 'No',
    background: 'Played milsim for three years with a smaller group. Looking for a unit with more structure.',
    arma: 'About 1,200 hours', previousUnits: 'Task Force Hollow (disbanded 2025)', roles: ['Aviation', 'NCO'], recruiterChat: 2,
    rejectNote: 'Tom sees Rejected on his application. He can still reply in the chat',
    messages: [
        { from: 'Sgt.Thackeray.B', when: '3 days ago', text: 'Hi Tom, welcome. Are you free for a candidate op this Saturday at 19:30 UK time?' },
        { from: 'Rct.Mercer.T', when: '3 days ago', text: 'Yes, I can make Saturday. Modpack is installed.' },
    ],
};

const zach: Application = {
    ...tom, id: 'zach', name: 'Zach Quarry', first: 'Zach', state: 'ACCEPTED', teamspeak: 'Rct.Quarry.Z', email: 'z.quarry@example.com',
    applied: '24 Nov 2026', decided: '27 Nov 2026', took: '3 days', born: '2 Jul 2001', age: '25 years 5 months', source: 'A friend', recruiterChat: 1,
    messages: [
        { from: 'Sgt.Thackeray.B', when: '15 days ago', text: 'Hi Zach, welcome. Can you make the candidate op on Saturday?' },
        { from: 'Rct.Quarry.Z', when: '15 days ago', text: 'Yes, see you there.' },
    ],
};

const leo: Application = {
    ...tom, id: 'leo', name: 'Leo Harwood', first: 'Leo', state: 'REJECTED', teamspeak: null, email: 'leo.harwood@example.com',
    applied: '17 Nov 2026', decided: '18 Nov 2026', took: '1 day', born: '30 Jan 2000', age: '26 years 10 months', source: 'YouTube', recruiterChat: 1,
    messages: [{ from: 'Sgt.Thackeray.B', when: '22 days ago', text: 'Hi Leo, welcome. Can you join us on TeamSpeak this week?' }],
};

export const applications: Record<string, Application> = { tom, zach, leo };
