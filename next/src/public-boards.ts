export type PublicBoard = {
    id: string;
    route: string;
    width: number;
    height: number;
    role: 'public' | 'applicant';
};

const publicBoards: PublicBoard[] = [
    { id: 'Public-1-Home', route: '/public/home', width: 1440, height: 991, role: 'public' },
    { id: 'Public-2-Sign-in', route: '/public/sign-in', width: 1440, height: 900, role: 'public' },
    { id: 'Public-3-Sign-in-filled', route: '/public/sign-in/filled', width: 1440, height: 900, role: 'public' },
    { id: 'Public-4-Sign-in-error', route: '/public/sign-in/error', width: 1440, height: 900, role: 'public' },
    { id: 'Public-5-Request-reset', route: '/public/reset', width: 1440, height: 900, role: 'public' },
    { id: 'Public-6-Reset-requested', route: '/public/reset/requested', width: 1440, height: 900, role: 'public' },
    { id: 'Public-7-Reset-password', route: '/public/reset/password', width: 1440, height: 900, role: 'public' },
    { id: 'Public-8-About', route: '/public/about', width: 1440, height: 2360, role: 'public' },
    { id: 'Public-9-Reset-password-mismatch', route: '/public/reset/mismatch', width: 1440, height: 900, role: 'public' },
    { id: 'Public-10-Reset-password-failed', route: '/public/reset/failed', width: 1440, height: 900, role: 'public' },
    { id: 'Apply-1-Information', route: '/apply/information', width: 1440, height: 1380, role: 'applicant' },
    { id: 'Apply-2-Identity', route: '/apply/identity', width: 1440, height: 1390, role: 'applicant' },
    { id: 'Apply-3-Email', route: '/apply/email', width: 1440, height: 900, role: 'applicant' },
    { id: 'Apply-4-TeamSpeak', route: '/apply/teamspeak', width: 1440, height: 900, role: 'applicant' },
    { id: 'Apply-5-Discord', route: '/apply/discord', width: 1440, height: 900, role: 'applicant' },
    { id: 'Apply-6-Details', route: '/apply/details', width: 1440, height: 1310, role: 'applicant' },
    { id: 'Apply-7-Submitted', route: '/apply/submitted', width: 1440, height: 1200, role: 'applicant' },
    { id: 'Apply-8-Accepted', route: '/apply/accepted', width: 1440, height: 1260, role: 'applicant' },
    { id: 'Apply-9-Rejected', route: '/apply/rejected', width: 1440, height: 900, role: 'applicant' },
    { id: 'Apply-10-Identity-passkey', route: '/apply/identity/passkey', width: 1440, height: 1340, role: 'applicant' },
    { id: 'Apply-11-Steam', route: '/apply/steam', width: 1440, height: 900, role: 'applicant' },
    { id: 'Apply-12-Communications-loading', route: '/apply/communications/loading', width: 1440, height: 900, role: 'applicant' },
    { id: 'W-Public-2-Sign-in-fix', route: '/public/sign-in', width: 1024, height: 900, role: 'public' },
    { id: 'W-Apply-7-Submitted-fix', route: '/apply/submitted', width: 1024, height: 1200, role: 'applicant' },
    { id: 'Mobile-117-Tablet-Sign-in', route: '/public/sign-in', width: 768, height: 1024, role: 'public' },
    { id: 'Mobile-118-Tablet-Apply', route: '/apply/information', width: 768, height: 1420, role: 'applicant' },
    { id: 'Mobile-13-Phone-Sign-in', route: '/public/sign-in', width: 375, height: 812, role: 'public' },
    { id: 'Mobile-14-Phone-Apply', route: '/apply/information', width: 375, height: 1880, role: 'applicant' },
    { id: 'Mobile-23-Phone-About', route: '/public/about', width: 375, height: 3560, role: 'public' },
    { id: 'Mobile-69-Phone-Reset-password', route: '/public/reset', width: 375, height: 812, role: 'public' },
    { id: 'Mobile-70-Phone-Check-email', route: '/public/reset/requested', width: 375, height: 812, role: 'public' },
    { id: 'Mobile-71-Phone-New-password', route: '/public/reset/password', width: 375, height: 812, role: 'public' },
];

export { publicBoards };
