import type { TreeNode } from './types';

export type FlatUnit = { node: TreeNode; depth: number; parent: TreeNode | null; path: string[] };

export type UnitMove = { unitId: string; parentId: string; index: number; sameParent: boolean; parentName: string; after: string | null };

export function flattenTree(nodes: TreeNode[]): FlatUnit[] {
    const walk = (items: TreeNode[], depth: number, parent: TreeNode | null, path: string[]): FlatUnit[] =>
        items.flatMap(node => [{ node, depth, parent, path }, ...walk(node.children ?? [], depth + 1, node, [...path, node.name])]);
    return walk(nodes, 0, null, []);
}

export function visibleUnits(units: FlatUnit[], collapsed: string[]): FlatUnit[] {
    const hidden = new Set<string>();
    return units.filter(unit => {
        if (unit.parent && (hidden.has(unit.parent.id) || collapsed.includes(unit.parent.id))) {
            hidden.add(unit.node.id);
            return false;
        }
        return true;
    });
}

function contains(node: TreeNode, id: string): boolean {
    return node.id === id || (node.children ?? []).some(child => contains(child, id));
}

export function dropMove(dragged: FlatUnit, target: FlatUnit): UnitMove | null {
    if (!dragged.parent || contains(dragged.node, target.node.id)) return null;
    const parent = target.parent ?? target.node;
    const siblings = (parent.children ?? []).filter(child => child.id !== dragged.node.id);
    const index = target.parent ? siblings.findIndex(child => child.id === target.node.id) + 1 : 0;
    return { unitId: dragged.node.id, parentId: parent.id, index, sameParent: parent.id === dragged.parent.id, parentName: parent.name, after: target.parent ? target.node.name : null };
}

export function stepMove(unit: FlatUnit, step: number): UnitMove | null {
    if (!unit.parent) return null;
    const siblings = unit.parent.children ?? [];
    const index = siblings.findIndex(child => child.id === unit.node.id) + step;
    if (index < 0 || index >= siblings.length) return null;
    return { unitId: unit.node.id, parentId: unit.parent.id, index, sameParent: true, parentName: unit.parent.name, after: null };
}

export const unitCount = (node: TreeNode) => node.memberIds?.length ?? 0;
