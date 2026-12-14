import { ranks as boardRanks } from '../../../src/command-org-ranks-fixture';
import boardTraining from '../../../src/command-org-training-fixture.json' with { type: 'json' };
import type { Member, Rank, Role, Training, TrainingCategory, TreeNode, Unit, UnitTree } from '../../../src/app/pages/command-org/types';

const boardRoles: [string, number][] = [
    ['2iC JSFAW', 1], ['Breacher', 1], ['Combat Medic', 1], ['Commander Officer Strike', 1], ['Commanding Officer JSFAW', 1], ['Commanding Officer Sabre', 1], ['Director Special Forces', 0],
    ['Gunner', 0], ['JSFAW Instructor', 0], ['JSFAW Pilot', 1], ['JSFAW Trainee', 0], ['Marksman', 0], ['NCOiC SFC', 0], ['NCOiC SFM', 0], ['NCOiC Sabre', 1], ['Platoon Mortarman', 1],
    ['Reaper 1', 1], ['Reaper 2', 0], ['Reaper 3', 1], ['Reaper Alpha', 1], ['Reaper Bravo', 0], ['Rifleman', 10], ['Rifleman (AT)', 1], ['Section 2iC', 1], ['Section Leader', 3], ['Sniper', 2],
    ['Team Leader', 4], ['Team Medic', 4], ['Trainee', 7], ['Troop Leader', 1], ['Zeus', 0]
];

export const ranks: Rank[] = boardRanks.map(([name, abbreviation, teamspeakGroup, discordRoleId], order) => ({ id: `rank-${order}`, name, abbreviation, teamspeakGroup, discordRoleId: discordRoleId ?? '', order }));
export const roles: Role[] = boardRoles.map(([name], order) => ({ id: `role-${order}`, name, order, roleType: 0 }));
export const trainingCategories: TrainingCategory[] = boardTraining.map((group, index) => ({ id: `category-${index}`, name: group.name }));
export const trainings: Training[] = boardTraining.flatMap((group, category) => group.rows.map(row => [row, category] as const)).map(([[name, shortName, teamspeakGroup], category], index) => ({ id: `training-${index}`, name: String(name), shortName: String(shortName), teamspeakGroup: teamspeakGroup === 'Not set' ? '' : String(teamspeakGroup), categoryId: `category-${category}` }));

const rankCounts = new Map(boardRanks.map(([name, , , , count]) => [name, count]));
const roleCounts = new Map(boardRoles.map(([name, count]) => [name, count]));

const node = (id: string, name: string, children: TreeNode[] = [], memberIds: string[] = []): TreeNode => ({ id, name, children, memberIds });

const featured: Member[] = [
    { id: 'm-abernethy', firstname: 'Fiona', lastname: 'Abernethy', nation: 'GBR', qualifications: { medic: false, engineer: false }, trainings: [], rankObject: { ...ranks[15] }, roleObject: { id: 'r', name: 'Platoon Mortarman' }, unitObject: { id: 'u-mortars', name: 'Mortars' }, unitObjects: [{ id: 'u-mortars', name: 'Mortars' }] },
    { id: 'm-ashworth', firstname: 'Robert', lastname: 'Ashworth', nation: 'GBR', qualifications: { medic: false, engineer: false }, trainings: [], rankObject: { ...ranks[4] }, roleObject: { id: 'r', name: 'Director Special Forces' }, unitObject: { id: 'u-sabre', name: 'Sabre Squadron' }, unitObjects: [{ id: 'u-sabre', name: 'Sabre Squadron' }] },
    { id: 'm-fairbairn', firstname: 'George', lastname: 'Fairbairn', nation: 'GBR', qualifications: { medic: true, engineer: false }, trainings: [trainings[0], trainings[22], trainings[23]].map(item => ({ ...item, name: item.name })), rankObject: { ...ranks[23] }, roleObject: { id: 'r', name: 'Combat Medic' }, unitObject: { id: 'u-boat', name: 'Boat Troop' }, unitObjects: [{ id: 'u-boat', name: 'Boat Troop' }, { id: 'u-path', name: 'Pathfinders' }] },
    { id: 'm-holloway', firstname: 'Peter', lastname: 'Holloway', nation: 'NLD', attachedTroop: 'u-boat', qualifications: { medic: true, engineer: false }, trainings: [trainings[0], trainings[22], trainings[23], trainings[24]], rankObject: { ...ranks[18] }, roleObject: { id: 'r', name: 'NCOiC SFM' }, unitObject: { id: 'u-sfm', name: 'SFM' }, unitObjects: [{ id: 'u-sfm', name: 'SFM', shortname: 'SFM', memberRole: 'NCOiC' }, { id: 'u-path', name: 'Pathfinders' }, { id: 'u-sr6', name: 'SR6 Side Op Missions' }] },
    { id: 'm-kowalski', firstname: 'Jan', lastname: 'Kowalski', nation: 'DEU', qualifications: { medic: false, engineer: true }, trainings: [trainings[0]], rankObject: { ...ranks[27] ?? ranks[0] }, roleObject: { id: 'r', name: 'Gunner' }, unitObject: { id: 'u-boat', name: 'Boat Troop' }, unitObjects: [{ id: 'u-boat', name: 'Boat Troop' }] }
];

function filler(): Member[] {
    const members: Member[] = [];
    const roleNames = [...roleCounts.entries()].flatMap(([name, count]) => Array.from({ length: count }, () => name));
    for (const rank of ranks) {
        for (let index = 0; index < (rankCounts.get(rank.name) ?? 0); index++) {
            const n = members.length;
            members.push({ id: `m-${n}`, firstname: String.fromCharCode(65 + (n % 26)), lastname: `Member${n}`, nation: 'GBR', qualifications: { medic: false, engineer: false }, trainings: trainings.filter((_, t) => (n + t) % 3 === 0), rankObject: rank, roleObject: { id: 'r', name: roleNames[n % roleNames.length] }, unitObject: { id: 'u-air', name: 'Air Troop' }, unitObjects: [{ id: 'u-air', name: 'Air Troop' }] });
        }
    }
    return members;
}

export const census: Member[] = [...featured, ...filler()];

export const unitTree: UnitTree = {
    combatNodes: [node('u-uksf', 'UKSF', [
        node('u-sabre', 'Sabre Squadron', [
            node('u-strike', 'Strike Element', [node('u-air', 'Air Troop', [], ['a', 'b', 'c', 'd', 'e', 'f']), node('u-boat', 'Boat Troop', [], ['a', 'b', 'c', 'd', 'e', 'f', 'g']), node('u-mob', 'Mobility Troop', [], ['a', 'b', 'c', 'd', 'e']), node('u-res', 'Reserves'), node('u-btu', 'Basic Training Unit')]),
            node('u-support', 'Support Element', [node('u-sfm', 'SFM', [], ['a', 'b', 'c', 'd']), node('u-sfc', 'SFC'), node('u-mortars', 'Mortars', [], ['a', 'b', 'c']), node('u-snipers', 'Snipers')])
        ], ['m-ashworth', 'x']),
        node('u-jsfaw', 'Joint Special Forces Aviation Wing', [node('u-cr', 'Combat Ready'), node('u-raf', 'RAF Cranwell')])
    ])],
    auxiliaryNodes: [node('u-cmd', 'Command Staff', [node('u-sr1', 'SR1 Recruitment'), node('u-sr6', 'SR6 Side Op Missions')])],
    secondaryNodes: [node('u-sec', 'Secondary', [node('u-path', 'Pathfinders')])]
};

export const airTroop: Unit = { id: 'u-air', name: 'Air Troop', shortname: 'Air Troop', branch: 0, parent: 'u-strike', callsign: 'Kestrel', icon: '', teamspeakGroup: '139', discordRoleId: '387258057182281728', preferShortname: false, order: 0, members: ['a', 'b'], parentName: 'Strike Element', unitMembers: [{ name: 'LAC.Ellingham.O', role: 'JSFAW Instructor' }, { name: 'Cpl.Marsh.D', role: 'Section Leader' }, { name: 'LCpl.Pryce.T', role: 'Team Medic', isAttachedMedic: true }] };

function flatten(nodes: TreeNode[], branch: number, parent = '000000000000000000000000'): Unit[] {
    return nodes.flatMap(item => [{ id: item.id, name: item.name, shortname: item.name, branch, parent, callsign: '', icon: '', teamspeakGroup: '', discordRoleId: '', preferShortname: false }, ...flatten(item.children, branch, item.id)]);
}

export const allUnits: Unit[] = [...flatten(unitTree.combatNodes, 0), ...flatten(unitTree.auxiliaryNodes, 1), ...flatten(unitTree.secondaryNodes, 2)];
