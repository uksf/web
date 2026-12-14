import { useApiQuery } from '../../query';

export type ChartType = 'combat' | 'auxiliary' | 'secondary';

export type UnitMember = { name: string; role?: string | null; chainOfCommandPosition?: string | null; isAttachedMedic?: boolean; attachedTroopName?: string | null };

export type ChartNode = { id: string; name: string; callsign?: string | null; children: ChartNode[]; members: UnitMember[] };

export type Unit = { id: string; name: string; callsign?: string | null; branch: number; parent?: string | null; parentName?: string | null; code?: string; unitMembers: UnitMember[] };

export const chartTypes: ChartType[] = ['combat', 'auxiliary', 'secondary'];

export const chartPath = (type: ChartType) => `/units/chart/${type}`;

export function useChart(type: ChartType | null) {
    return useApiQuery<ChartNode>(type ? chartPath(type) : null);
}

export function useUnit(id: string) {
    return useApiQuery<Unit | null>(`/units/${encodeURIComponent(id)}`);
}

export const unitHref = (id: string) => `/units/${id}`;

export function stacks(node: ChartNode): ChartNode[][] | null {
    const leaves = node.children.every(child => !child.children.length);
    if (!leaves || node.children.length < 4) return null;
    const half = Math.ceil(node.children.length / 2);
    return [node.children.slice(0, half), node.children.slice(half)];
}

export function nodePath(root: ChartNode | undefined, id: string): ChartNode[] {
    if (!root) return [];
    if (root.id === id) return [root];
    for (const child of root.children) {
        const path = nodePath(child, id);
        if (path.length) return [root, ...path];
    }
    return [];
}

export function attachmentLabel(member: UnitMember): string | null {
    if (member.isAttachedMedic) return 'Attached medic';
    if (member.attachedTroopName) return `Attached to ${member.attachedTroopName}`;
    return null;
}
