export type ProfileBoard = {
    id: string;
    width: number;
    height: number;
    route: string;
    role: string;
    fixture: string;
};

const desktop = [
    ['Profile-1-Mine', 2900, 'mine', 'member'],
    ['Profile-2-Member', 2340, 'member', 'command'],
    ['Profile-3-Change-name', 1000, 'change-name', 'member'],
    ['Profile-4-Change-password', 1000, 'change-password', 'member'],
    ['Profile-5-TeamSpeak-select', 1000, 'teamspeak-select', 'member'],
    ['Profile-6-TeamSpeak-code', 1000, 'teamspeak-code', 'member'],
    ['Profile-7-Applicant', 920, 'applicant', 'applicant'],
    ['Profile-8-Discharged', 900, 'discharged', 'command'],
    ['Profile-9-Passkey-remove', 1000, 'passkey-remove', 'member'],
    ['Profile-10-TeamSpeak-connected', 1000, 'teamspeak-connected', 'member'],
    ['Profile-11-TeamSpeak-failed', 1000, 'teamspeak-failed', 'member'],
    ['Profile-12-Passkeys-unsupported', 2900, 'passkeys-unsupported', 'member'],
    ['Profile-13-Discharged-public', 900, 'discharged-public', 'member'],
    ['Profile-14-Member-public', 2340, 'member-public', 'member'],
] as const;

export const profileBoards: ProfileBoard[] = [
    ...desktop.map(([id, height, fixture, role]) => ({ id, width: 1440, height, route: `/profile/${fixture}`, role, fixture })),
    { id: 'W-Profile-1-Mine-fix', width: 1024, height: 2900, route: '/profile/mine', role: 'member', fixture: 'mine' },
    { id: 'Mobile-119-Tablet-Profile', width: 768, height: 4250, route: '/profile/mine', role: 'member', fixture: 'mine' },
    { id: 'Mobile-15-Phone-Profile', width: 375, height: 4640, route: '/profile/mine', role: 'member', fixture: 'mine' },
    { id: 'Mobile-124-Phone-Profile-menu', width: 375, height: 812, route: '/home/phone-profile-menu', role: 'member', fixture: 'phone-profile-menu' },
];
