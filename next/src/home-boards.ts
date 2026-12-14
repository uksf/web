export type HomeSpec = {
    id: string;
    file: string;
    width: number;
    height: number;
    frameH: number;
    bodyH: number;
    layout: 'desk' | 'wide' | 'tablet' | 'phone';
    kind: 'member' | 'applicant' | 'guest' | 'loa';
    hero: 'op' | 'training' | 'applicant' | 'live' | 'guest';
    action: 'list' | 'clear' | 'none';
    nav: 'full' | 'view' | 'applicant';
    teamspeak: boolean;
    funding: 'bar' | 'states' | 'none';
    overlay: 'none' | 'bell' | 'bell-empty' | 'profile' | 'stop' | 'viewing' | 'version';
    sand: string;
    sandW: number;
    sandH: number;
};

const desk = { layout: 'desk' as const, kind: 'member' as const, hero: 'op' as const, action: 'list' as const, nav: 'full' as const, teamspeak: true, funding: 'bar' as const, overlay: 'none' as const, sand: 'page', sandW: 1440, sandH: 1388, frameH: 1388, bodyH: 1144 };

export const homeBoards: HomeSpec[] = [
    { ...desk, id: 'Home-1-Home', file: 'Home-1-Home.dc.html', width: 1440, height: 1388 },
    { ...desk, id: 'Home-2-Notifications', file: 'Home-2-Notifications.dc.html', width: 1440, height: 900, frameH: 1208, overlay: 'bell', sandH: 900 },
    { ...desk, id: 'Home-3-Notifications-empty', file: 'Home-3-Notifications-empty.dc.html', width: 1440, height: 900, frameH: 1208, overlay: 'bell-empty', sandH: 900 },
    { ...desk, id: 'Home-4-Profile-menu', file: 'Home-4-Profile-menu.dc.html', width: 1440, height: 900, frameH: 900, bodyH: 836, overlay: 'profile', sandH: 900 },
    { ...desk, id: 'Home-5-New-LOA', file: 'Home-5-New-LOA.dc.html', width: 1440, height: 900, frameH: 1200, bodyH: 1136, kind: 'loa', sand: 'page-loa', sandH: 900 },
    { ...desk, id: 'Home-6-Impersonating', file: 'Home-6-Impersonating.dc.html', width: 1440, height: 900, frameH: 900, bodyH: 836, overlay: 'viewing', action: 'clear', nav: 'view', sandH: 900 },
    { ...desk, id: 'Home-7-New-version', file: 'Home-7-New-version.dc.html', width: 1440, height: 900, frameH: 900, bodyH: 836, overlay: 'version', sandH: 900 },
    { ...desk, id: 'Home-8-Applicant', file: 'Home-8-Applicant.dc.html', width: 1440, height: 1171, frameH: 1171, bodyH: 927, kind: 'applicant', hero: 'applicant', action: 'none', nav: 'applicant', sand: 'page-applicant', sandH: 1171 },
    { ...desk, id: 'Home-9-Live-op', file: 'Home-9-Live-op.dc.html', width: 1440, height: 1470, frameH: 1470, bodyH: 1226, hero: 'live', sand: 'page-live', sandH: 1470 },
    { ...desk, id: 'Home-10-No-main-op', file: 'Home-10-No-main-op.dc.html', width: 1440, height: 1388, hero: 'training' },
    { ...desk, id: 'Home-11-No-action', file: 'Home-11-No-action.dc.html', width: 1440, height: 1317, frameH: 1317, bodyH: 1073, action: 'clear', sand: 'page-quiet', sandH: 1317 },
    { ...desk, id: 'Home-12-TeamSpeak-empty', file: 'Home-12-TeamSpeak-empty.dc.html', width: 1440, height: 1209, frameH: 1209, bodyH: 965, teamspeak: false, sand: 'page-ts', sandH: 1209 },
    { ...desk, id: 'Home-13-Stop-viewing', file: 'Home-13-Stop-viewing.dc.html', width: 1440, height: 900, frameH: 900, bodyH: 836, overlay: 'stop', action: 'clear', nav: 'view', sandH: 900 },
    { ...desk, id: 'Home-14-Funding-states', file: 'Home-14-Funding-states.dc.html', width: 1440, height: 1208, funding: 'states', action: 'none' },
    { ...desk, id: 'W-Home-1-Home-fix', file: 'W-Home-1-Home-fix.dc.html', width: 1024, height: 1388, layout: 'wide', sandW: 1024 },
    { ...desk, id: 'Mobile-116-Tablet-Home', file: 'Mobile-116-Tablet-Home.dc.html', width: 768, height: 2190, frameH: 2190, bodyH: 1936, layout: 'tablet', sandW: 768, sandH: 2190 },
    { ...desk, id: 'Mobile-12-Phone-Home', file: 'Mobile-12-Phone-Home.dc.html', width: 375, height: 1964, frameH: 1764, bodyH: 0, layout: 'phone', sand: 'page-phone', sandW: 375, sandH: 1964 },
    { ...desk, id: 'Mobile-22-Phone-Home-signed-out', file: 'Mobile-22-Phone-Home-signed-out.dc.html', width: 375, height: 1862, frameH: 1862, bodyH: 0, layout: 'phone', kind: 'guest', hero: 'guest', sand: 'page-out', sandW: 375, sandH: 1862 },
];

export const home1920: HomeSpec = { ...desk, id: 'Home-1920-Home', file: 'Home-1920-Home.dc.html', width: 1920, height: 1388, sandW: 1920 };

export const allHomeBoards = [...homeBoards, home1920];

const phoneProfileMenu: HomeSpec = { ...homeBoards[16], id: 'phone-profile-menu', frameH: 812, sand: 'page-phone-menu', sandH: 812, overlay: 'profile' };

export function homeSpec(id: string) {
    return [...allHomeBoards, phoneProfileMenu].find(board => board.id === id) ?? homeBoards[0];
}
