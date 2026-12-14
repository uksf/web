export type Training = { id: string; name: string; shortName: string; teamspeakGroup?: string; categoryId?: string | null };
export type TrainingCategory = { id: string; name: string };
export type Rank = { id: string; name: string; abbreviation: string; teamspeakGroup: string; discordRoleId: string; order: number };
export type Role = { id: string; name: string; order?: number; roleType?: number };
export type RolesDataset = { roles: Role[] };

export type MemberUnit = { id: string; name: string; shortname?: string; memberRole?: string; branch?: number };

export type Member = {
    id: string;
    firstname: string;
    lastname: string;
    nation?: string;
    attachedTroop?: string | null;
    qualifications: { medic: boolean; engineer: boolean };
    trainings: Training[];
    rankObject?: Rank | null;
    roleObject?: Role | null;
    unitObject?: MemberUnit | null;
    unitObjects?: MemberUnit[];
};

export type Paged<T> = { data: T[]; totalCount: number };

export type TreeNode = { id: string; name: string; shortname?: string; children: TreeNode[]; memberIds?: string[]; order?: number };
export type UnitTree = { combatNodes: TreeNode[]; auxiliaryNodes: TreeNode[]; secondaryNodes: TreeNode[] };

export type UnitMember = { name: string; role: string; isAttachedMedic?: boolean; attachedTroopName?: string | null };

export type Unit = {
    id: string;
    name: string;
    shortname: string;
    branch: number;
    parent: string;
    callsign: string;
    icon: string;
    teamspeakGroup: string;
    discordRoleId: string;
    preferShortname: boolean;
    order?: number;
    members?: string[];
    parentName?: string;
    unitMembers?: UnitMember[];
};

export const emptyParent = '000000000000000000000000';

export function memberName(member: Member): string {
    const initial = member.firstname ? `.${member.firstname[0]}` : '';
    const rank = member.rankObject?.abbreviation ? `${member.rankObject.abbreviation}.` : '';
    return `${rank}${member.lastname}${initial}`;
}
