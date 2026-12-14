export type ModLoad = 'all' | 'server' | 'none';
export type ServerDraft = {
    name: string; displayName: string; port: string; apiPort: string; headless: number; profile: string;
    serverPassword: string; adminPassword: string; environment: string; runAlone: boolean; mods: Record<string, ModLoad>;
};

export const allMods = ['@CBA_A3', '@AH-64D', '@CUP_Terrains_ACE_compat', '@CUP_Terrains_Core', '@CUP_Terrains_Maps', '@CUP_Terrains_Maps_2', '@CUP_Units', '@CUP_Vehicles', '@CUP_Vehicles_ACE_compat', '@CUP_Weapons', '@CUP_Weapons_ACE_compat', '@intercept', '@Jbad', '@KAT', '@Kapaulio', '@uksf', '@uksf_ace', '@uksf_acre2', '@uksf_air', '@uksf_dependencies', '@uksf_npc_voices', '@uksf_server', '@Lythium', '@Ruha', '@Sefrou_Ramal', '@spe', '@Vinjesvingen', '@zen'];
export const environments = ['Release', 'RC', 'Dev'];
export const headlessCounts = [0, 1, 2, 3];

const rcAll = ['@CBA_A3', '@CUP_Terrains_ACE_compat', '@CUP_Terrains_Core', '@CUP_Terrains_Maps', '@CUP_Terrains_Maps_2', '@CUP_Units', '@CUP_Vehicles', '@CUP_Vehicles_ACE_compat', '@CUP_Weapons', '@CUP_Weapons_ACE_compat', '@Jbad', '@Kapaulio', '@uksf', '@uksf_ace', '@uksf_acre2', '@uksf_air', '@uksf_dependencies', '@zen'];
const rcServer = ['@intercept', '@uksf_server'];

export const newServer: ServerDraft = { name: '', displayName: '', port: '', apiPort: '', headless: 0, profile: '', serverPassword: '', adminPassword: '', environment: 'Release', runAlone: false, mods: {} };

export const rcServerDraft: ServerDraft = {
    name: 'RC', displayName: 'UKSF | Release Candidate', port: '2392', apiPort: '6900', headless: 1, profile: 'RcServer',
    serverPassword: 'rc-entry', adminPassword: 'rc-admin-1', environment: 'RC', runAlone: false,
    mods: Object.fromEntries([...rcAll.map(mod => [mod, 'all']), ...rcServer.map(mod => [mod, 'server'])]),
};

export function modSummary(mods: Record<string, ModLoad>) {
    const all = Object.values(mods).filter(load => load === 'all').length;
    const server = Object.values(mods).filter(load => load === 'server').length;
    return all || server ? `${all} loaded by all, ${server} server only` : 'None selected';
}
