export type GuideStep = { title: string; items: string[]; shots: [caption: string, file: string][] };

export const autoconfigUrl = 'https://modpack.uk-sf.co.uk/.a3s/autoconfig';
export const arma3SyncUrl = 'https://uk-sf.co.uk/arma3sync-1-7-102.zip';

export const guideSteps: GuideStep[] = [
    { title: 'Install Arma3Sync', items: ['Install wherever you prefer', 'Right click Arma3Sync.exe or the shortcut', "Select 'Properties'", "Check 'Run this program as an administrator'"], shots: [['Arma3Sync run as administrator', 'a3sadmin']] },
    { title: 'Set up Arma3Sync', items: ['Set executable location to arma3_x64.exe', 'Set addon search directory to arma 3 location'], shots: [['Executable location', 'a3sexe'], ['Addon search directory', 'a3sloc']] },
    { title: 'Add the repository', items: ["Click 'Repositories'", 'Click blue plus', `Paste ${autoconfigUrl} into 'Public auto-config url'`, "Set name as 'UKSF'", "Press 'Import' and 'OK'"], shots: [['Add repository dialog', 'a3srepoadd']] },
    { title: 'Connect to the repository', items: ["Select 'UKSF' in the list", "Press 'Connect' (Page with blue arrow)"], shots: [['Connect button', 'a3srepoconnect']] },
    { title: 'Check the repository', items: ["Press 'Check for Addons' (Green Tick)", "Press 'Settings'", "Set 'Maximum number of connections' to 10"], shots: [['Check for Addons button', 'a3srepocheck'], ['Connection settings', 'a3sreposettings']] },
    { title: 'Download the mods', items: ["Look in the 'Repository content' panel", 'Any entry in red or with a yellow triangle indicates a missing or incomplete mod', "Press 'Select All'", "Press 'Start'", 'Allow time for the mods to download'], shots: [['Repository content', 'a3sdownload']] },
    { title: 'Create the modset', items: ['Make sure mods are fully downloaded', "Select 'Addons' tab", "Press 'Modsets'", "Select 'UKSF'", "Press 'OK'", "Check 'Addons Groups' panel contains a folder named 'UKSF'", 'Ensure the folder is checked'], shots: [['Modsets button', 'a3smodset'], ['Select the UKSF modset', 'a3smodsetselect'], ['UKSF modset checked', 'a3smodsetcheck']] },
    { title: 'Set up ACRE', items: ['Run Arma 3 with TeamSpeak closed. ACRE will be installed automatically.'], shots: [] },
    { title: 'Run TeamSpeak as admin', items: ['TeamSpeak must always be run as administrator', "As with Arma3Sync, set your 'ts3client_win64.exe' or your shortcut to run as administrator"], shots: [['TeamSpeak run as administrator', 'tsadmin']] }
];

export const guideGroups = [{ label: 'Arma3Sync', start: 0, end: 2 }, { label: 'Repository', start: 2, end: 6 }, { label: 'Game and radio', start: 6, end: 9 }];

export const troubleshooting: [string, string[]][] = [
    ["Can't join server", ['Check for addons by connecting to the repository in Arma3Sync', 'Ensure there are no mods with a yellow triangle or in red text', 'Ensure you are not subscribed to any mods on the Steam Workshop that we also use', 'This is most commonly CBA_A3, ACE3, CUP_Terrains']],
    ["Can't hear anyone or no one can hear me", ["You need to be in the 'ACRE' channel in TeamSpeak", 'TeamSpeak MUST be run as administrator', 'Make sure the ACRE2 plugin is enabled']]
];
