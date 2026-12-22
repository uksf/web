const at = (time: string, day = '17') => `2026-10-${day}T${time}Z`;

const idle = { running: false, launching: false, stopPhase: 0, stopPhaseEnteredAt: null, stopRequestedAt: null };
const upload = (producerId: number, role: string, segments: number, bytes: number, lastUploadAt: string) => ({ producerId, role, tokenIssued: true, segments, lastSegNo: segments, bytes, lastUploadAt });
const mb = (value: number) => Math.round(value * 1024 * 1024);

export const lifecycleNow = at('13:23:07');

export const mainServer = {
    serverId: 'main', name: 'Main', processId: 18422, processStartedAt: at('13:05:00'), headlessClientProcesses: 2,
    status: { ...idle, running: true },
    lastSaveReport: { event: 'mission_ended', outcome: 'saved', reportedAt: at('13:11:03') },
    session: { sessionId: 'main-run', mission: 'kr_iron_wake_2', started: at('13:11:08'), ended: null },
    lastSave: { key: 'main', saveId: 's1', savedAt: at('13:11:02'), inSession: true },
    producers: [upload(1, 'server', 4, mb(12.4), at('13:18:41')), upload(2, 'client', 2, mb(1.8), at('13:20:03'))],
    run: 'main-run', goal: 'play', phase: 'running', phaseAt: at('13:11:03'),
    phases: [{ goal: 'play', phase: 'running', at: at('13:11:03') }],
    reportedProducers: [{ id: 1, role: 'server', seal: 'sealed', departed: false }, { id: 2, role: 'hc1', seal: '', departed: false }]
};

export const trainingServer = {
    serverId: 'training', name: 'Training', processId: null, processStartedAt: null, headlessClientProcesses: 0,
    status: idle, lastSaveReport: null, session: null,
    lastSave: { key: 'training', saveId: 's2', savedAt: at('20:04:18', '16'), inSession: false },
    producers: [], run: null, goal: null, phase: null, phaseAt: null, phases: [], reportedProducers: []
};

export const sideOpsServer = {
    serverId: 'side', name: 'Side ops', processId: 19004, processStartedAt: at('11:45:00'), headlessClientProcesses: 1,
    status: { ...idle, running: true, stopPhase: 3, stopPhaseEnteredAt: at('13:17:07'), stopRequestedAt: at('13:17:02') },
    lastSaveReport: { event: 'shutdown_stopping', outcome: 'failed', reportedAt: at('13:16:48') },
    session: { sessionId: 'a4c91e20-7b33-4d18-9f02-6c8e1d44ab70', mission: 'kr_night_harbour', started: at('11:48:19'), ended: null },
    lastSave: { key: 'side', saveId: 's3', savedAt: at('12:02:44'), inSession: true },
    producers: [upload(1, 'server', 6, mb(48.2), at('13:16:55')), upload(2, 'client', 3, mb(9.1), at('13:15:22')), upload(3, 'client', 2, mb(3.4), at('13:02:37')), upload(4, 'hc1', 1, 240 * 1024, at('13:09:51'))],
    run: 'a4c91e20-7b33-4d18-9f02-6c8e1d44ab70', goal: 'shutdown', phase: 'stopping', phaseAt: at('13:17:07'),
    phases: [
        { goal: 'play', phase: 'running', at: at('11:48:22') }, { goal: 'shutdown', phase: 'ending', at: at('13:16:40') },
        { goal: 'shutdown', phase: 'saving', at: at('13:16:44') }, { goal: 'shutdown', phase: 'stopping', at: at('13:17:07') }
    ],
    reportedProducers: [{ id: 1, role: 'server', seal: '', departed: false }, { id: 2, role: 'hc1', seal: 'sealed', departed: false }, { id: 3, role: 'hc2', seal: '', departed: true }]
};

export const legacyServer = {
    ...trainingServer, serverId: 'dev', name: 'Dev', processId: 17660, processStartedAt: at('08:10:00'),
    status: { ...idle, running: true },
    lastSaveReport: { event: 'mission_ended', outcome: 'saved', reportedAt: at('13:20:12') },
    session: { sessionId: 'dev-run', mission: 'fieldcraft_week1', started: at('08:15:33'), ended: null },
    lastSave: { key: 'dev', saveId: 's4', savedAt: at('13:20:11'), inSession: true },
    producers: [upload(1, 'server', 2, mb(4.1), at('13:19:58'))]
};

export const lifecycleServers = [mainServer, trainingServer, sideOpsServer];
