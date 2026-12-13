export type HomeBoard = {
    file: string;
    width: number;
    height: number;
    route?: string;
    note: string;
};

export const homeBoards: HomeBoard[] = [
    { file: 'Home-1-Home.dc.html', width: 1440, height: 1388, route: '/', note: 'Desktop member home' },
    { file: 'Home-2-Notifications.dc.html', width: 1440, height: 900, note: 'Bell panel open' },
    { file: 'Home-3-Notifications-empty.dc.html', width: 1440, height: 900, note: 'Bell panel empty' },
    { file: 'Home-4-Profile-menu.dc.html', width: 1440, height: 900, note: 'Profile menu' },
    { file: 'Home-5-New-LOA.dc.html', width: 1440, height: 900, note: 'New LOA dialog' },
    { file: 'Home-6-Impersonating.dc.html', width: 1440, height: 900, note: 'Viewing as another member' },
    { file: 'Home-7-New-version.dc.html', width: 1440, height: 900, note: 'New version strip' },
    { file: 'Home-8-Applicant.dc.html', width: 1440, height: 1171, note: 'Applicant home' },
    { file: 'Home-9-Live-op.dc.html', width: 1440, height: 1470, note: 'Live operation' },
    { file: 'Home-10-No-main-op.dc.html', width: 1440, height: 1388, note: 'No main operation' },
    { file: 'Home-11-No-action.dc.html', width: 1440, height: 1317, note: 'No action needed' },
    { file: 'Home-12-TeamSpeak-empty.dc.html', width: 1440, height: 1209, note: 'TeamSpeak empty' },
    { file: 'Home-13-Stop-viewing.dc.html', width: 1440, height: 900, note: 'Stop viewing in the profile menu' },
    { file: 'Home-14-Funding-states.dc.html', width: 1440, height: 1208, note: 'Funding card states' },
    { file: 'W-Home-1-Home-fix.dc.html', width: 1024, height: 1388, note: '1024 home' },
    { file: 'Mobile-116-Tablet-Home.dc.html', width: 768, height: 2190, note: 'Tablet home' },
    { file: 'Mobile-12-Phone-Home.dc.html', width: 375, height: 1964, note: 'Phone home' },
    { file: 'Mobile-22-Phone-Home-signed-out.dc.html', width: 375, height: 1862, note: 'Phone home signed out' },
];
