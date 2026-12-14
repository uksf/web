export const guideSteps = [
    { title: 'Install Arma3Sync', items: ['Install wherever you prefer', 'Right click Arma3Sync.exe or the shortcut', "Select 'Properties'", "Check 'Run this program as an administrator'"], shots: ['Arma3Sync run as administrator'] },
    { title: 'Set up Arma3Sync', items: ['Set executable location to arma3_x64.exe', 'Set addon search directory to arma 3 location'], shots: ['Executable location', 'Addon search directory'] },
    { title: 'Add the repository', items: ["Click 'Repositories'", 'Click blue plus', "Paste https://modpack.uk-sf.co.uk/.a3s/autoconfig into 'Public auto-config url'", "Set name as 'UKSF'", "Press 'Import' and 'OK'"], shots: ['Add repository dialog'] },
    { title: 'Connect to the repository', items: ["Select 'UKSF' in the list", "Press 'Connect' (Page with blue arrow)"], shots: ['Connect button'] },
    { title: 'Check the repository', items: ["Press 'Check for Addons' (Green Tick)", "Press 'Settings'", "Set 'Maximum number of connections' to 10"], shots: ['Check for Addons button', 'Connection settings'] },
    { title: 'Download the mods', items: ["Look in the 'Repository content' panel", 'Any entry in red or with a yellow triangle indicates a missing or incomplete mod', "Press 'Select All'", "Press 'Start'", 'Allow time for the mods to download'], shots: ['Repository content'] },
    { title: 'Create the modset', items: ['Make sure mods are fully downloaded', "Select 'Addons' tab", "Press 'Modsets'", "Select 'UKSF'", "Press 'OK'", "Check 'Addons Groups' panel contains a folder named 'UKSF'", 'Ensure the folder is checked'], shots: ['Modsets button', 'Select the UKSF modset', 'UKSF modset checked'] },
    { title: 'Set up ACRE', items: ['Run Arma 3 with TeamSpeak closed. ACRE will be installed automatically.'], shots: [] },
    { title: 'Run TeamSpeak as admin', items: ['TeamSpeak must always be run as administrator', "As with Arma3Sync, set your 'ts3client_win64.exe' or your shortcut to run as administrator"], shots: ['TeamSpeak run as administrator'] },
];
