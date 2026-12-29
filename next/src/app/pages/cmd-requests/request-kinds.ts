import { useApiQuery } from '../../query';
import type { Option } from './chip-picker';

export type RequestKind = 'rank' | 'transfer' | 'role' | 'position' | 'removal' | 'medic' | 'discharge' | 'training';

export const requestKinds: { kind: RequestKind; icon: string; colour: string; label: string }[] = [
    { kind: 'rank', icon: 'stars', colour: '#6fb87a', label: 'Promote or demote' },
    { kind: 'transfer', icon: 'swap_horiz', colour: '#6498d4', label: 'Transfer' },
    { kind: 'role', icon: 'assignment_ind', colour: '#9b85c8', label: 'Assign role' },
    { kind: 'position', icon: 'military_tech', colour: '#b8966c', label: 'Chain of command position' },
    { kind: 'removal', icon: 'group_off', colour: '#d76b7c', label: 'Unit removal' },
    { kind: 'medic', icon: 'medical_services', colour: '#4ab0b8', label: 'Medic attachment' },
    { kind: 'discharge', icon: 'person_off', colour: '#d04444', label: 'Discharge' },
    { kind: 'training', icon: 'school', colour: '#8fb08a', label: 'Update training' }
];

export const kindLabel = (kind: RequestKind) => requestKinds.find(item => item.kind === kind)!.label;

export const multiRecipient = (kind: RequestKind) => kind === 'rank' || kind === 'transfer' || kind === 'role' || kind === 'discharge';

export const createPath: Record<Exclude<RequestKind, 'training'>, string> = {
    rank: '/commandrequests/create/rank',
    transfer: '/commandrequests/create/transfer',
    role: '/commandrequests/create/role',
    position: '/commandrequests/create/chainofcommandposition',
    removal: '/commandrequests/create/unitremoval',
    medic: '/commandrequests/create/medicattachment',
    discharge: '/commandrequests/create/discharge'
};

export const valueLabel: Partial<Record<RequestKind, string>> = { rank: 'New rank', transfer: 'New unit', role: 'New role', position: 'Unit', removal: 'Unit', medic: 'Troop' };

type BasicAccount = { id: string; displayName: string };
type Rank = { name: string; abbreviation: string };
type Unit = { id: string; name: string; members?: string[]; chainOfCommand?: { first?: string; second?: string; third?: string; nco?: string } };

type RosterAccount = { id: string; rank: string; roleAssignment: string };

const toOptions = (accounts: BasicAccount[] | undefined): Option[] => (accounts ?? []).map(account => ({ value: account.id, label: account.displayName }));
const unitOptions = (units: Unit[] | undefined): Option[] => (units ?? []).map(unit => ({ value: unit.id, label: unit.name }));

export function useMembers(reverse = false) {
    const query = useApiQuery<BasicAccount[]>(reverse ? '/accounts/members?reverse=true' : '/accounts/members');
    return { options: toOptions(query.data), check: { name: 'Recipients', query } };
}

type Holders = (value: string) => string[];

const latest = { staleTime: 0 };

export function useHolders(kind: RequestKind) {
    const byRoster = kind === 'rank' || kind === 'role';
    const roster = useApiQuery<RosterAccount[]>(byRoster ? '/accounts/roster' : null, latest);
    const units = useApiQuery<Unit[]>(kind === 'transfer' ? '/units' : null, latest);
    const held = (account: RosterAccount) => kind === 'rank' ? account.rank : account.roleAssignment || 'None';
    const holders: Holders = value => byRoster
        ? (roster.data ?? []).filter(account => held(account) === value).map(account => account.id)
        : units.data?.find(unit => unit.id === value)?.members ?? [];
    return { holders, checks: byRoster ? [{ name: 'Current ranks and roles', query: roster }] : [] };
}

const heldNoun: Partial<Record<RequestKind, string>> = { rank: 'rank', role: 'role', transfer: 'unit' };

export function blockHeld(kind: RequestKind, options: Option[], recipients: string[], members: Option[], holders: Holders): Option[] {
    return options.map(option => {
        const having = holders(option.value).filter(id => recipients.includes(id));
        if (!having.length) return option;
        if (recipients.length === 1) return { ...option, blocked: `Current ${heldNoun[kind]}` };
        return { ...option, blocked: having.length === 1 ? `${members.find(member => member.value === having[0])?.label ?? 'One recipient'} has this` : `${having.length} recipients have this` };
    });
}

export function blockHolders(kind: RequestKind, members: Option[], value: string, holders: Holders): Option[] {
    if (!value) return members;
    const having = new Set(holders(value));
    return members.map(member => having.has(member.value) ? { ...member, blocked: `Already has this ${heldNoun[kind]}` } : member);
}

export function useValueOptions(kind: RequestKind, recipient: string) {
    const account = useApiQuery<{ attachedTroop?: string | null }>(kind === 'medic' && recipient ? `/accounts/${recipient}` : null, latest);
    const ranks = useApiQuery<Rank[]>(kind === 'rank' ? '/ranks' : null);
    const roles = useApiQuery<{ roles: { name: string }[] }>(kind === 'role' ? '/roles' : null);
    const units = useApiQuery<Unit[]>(kind === 'transfer' ? '/units' : kind === 'medic' ? '/units?filter=combat' : kind === 'position' && recipient ? `/units?accountId=${recipient}` : null);
    const auxiliary = useApiQuery<Unit[]>(kind === 'removal' && recipient ? `/units?filter=auxiliary&accountId=${recipient}` : null);
    const secondary = useApiQuery<Unit[]>(kind === 'removal' && recipient ? `/units?filter=secondary&accountId=${recipient}` : null);
    if (kind === 'rank') return { options: [...(ranks.data ?? [])].reverse().map(rank => ({ value: rank.name, label: rank.name })), checks: [{ name: 'Ranks', query: ranks }] };
    if (kind === 'role') return { options: [{ value: 'None', label: 'None' }, ...(roles.data?.roles ?? []).map(role => ({ value: role.name, label: role.name }))], checks: [{ name: 'Roles', query: roles }] };
    if (kind === 'removal') return { options: recipient ? unitOptions([...(auxiliary.data ?? []), ...(secondary.data ?? [])]) : [], checks: recipient ? [{ name: 'Auxiliary units', query: auxiliary }, { name: 'Secondary units', query: secondary }] : [] };
    if (kind === 'medic') {
        const attached = account.data?.attachedTroop ?? '';
        const blocked = attached ? 'Current troop' : 'Not attached';
        const options = [{ value: '', label: 'None' }, ...unitOptions(units.data)].map(option => account.data && option.value === attached ? { ...option, blocked } : option);
        return { options, checks: [{ name: 'Units', query: units }, ...(recipient ? [{ name: 'Current troop', query: account }] : [])] };
    }
    if (kind === 'discharge' || (kind === 'position' && !recipient)) return { options: [], checks: [] };
    return { options: unitOptions(units.data), checks: [{ name: 'Units', query: units }] };
}

export function usePositions(recipient: string, unitId: string): Option[] {
    const units = useApiQuery<Unit[]>(recipient ? `/units?accountId=${recipient}` : null);
    const unit = units.data?.find(item => item.id === unitId);
    if (!unit) return [];
    const chain = unit.chainOfCommand ?? {};
    const held = (id: string | undefined) => !!id && id === recipient;
    const positions = [['1iC', chain.first], ['2iC', chain.second], ['3iC', chain.third], ['NCOiC', chain.nco]] as const;
    const holdsNone = !positions.some(([, id]) => held(id));
    return [{ value: 'None', label: 'None', blocked: holdsNone ? 'Holds no position' : undefined }, ...positions.map(([name, id]) => ({ value: name, label: name, blocked: held(id) ? 'Current position' : undefined }))];
}
