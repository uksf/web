import { useState } from 'react';
import { Chevron, Expand } from '../../../ui/expand';
import { useApiQuery } from '../../query';

export type TreeNode = { name: string; path: string; isDirectory: boolean; hasChildren: boolean };
export type TreeActions = { mode: (node: TreeNode) => 'selected' | 'inside' | 'free'; include: (node: TreeNode) => void; exclude: (node: TreeNode) => void; deselect: (node: TreeNode) => void };

const treePath = (path?: string) => path === undefined ? '/backups/tree' : `/backups/tree?${new URLSearchParams({ path })}`;

const actionFor = { selected: ['remove_circle_outline', 'Stop backing up'], inside: ['block', 'Leave out'], free: ['add_circle_outline', 'Back up'] } as const;

function Branch({ path, depth, actions }: { path?: string; depth: number; actions: TreeActions }) {
    const query = useApiQuery<TreeNode[]>(treePath(path));
    const [open, setOpen] = useState<string[]>([]);
    const indent = depth ? { paddingLeft: 16 + depth * 20 } : undefined;
    if (query.isPending) return <div className="tr2" style={indent}><span className="spin2" role="status" aria-label="Loading folders" /></div>;
    if (query.isError) return <div data-feedback-secret className="tr2 bad" style={indent}>{query.error?.error || 'The folders did not load'}</div>;
    return <>{query.data.map(node => {
        const expanded = open.includes(node.path);
        const mode = actions.mode(node);
        const [icon, verb] = actionFor[mode];
        const act = mode === 'selected' ? actions.deselect : mode === 'inside' ? actions.exclude : actions.include;
        return [<div className="lrow s42 tr2" style={indent} key={node.path}>
            {node.hasChildren ? <button type="button" className="tgx icb" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`} data-tip={expanded ? 'Collapse' : 'Expand'} onClick={() => setOpen(expanded ? open.filter(item => item !== node.path) : [...open, node.path])}><Chevron open={expanded} side /></button> : <i className="mi" aria-hidden="true" style={{ width: 18 }} />}
            <i className="mi">{node.isDirectory ? 'folder' : 'description'}</i><span className={mode === 'selected' ? 'ok' : undefined}>{node.name}</span><span className="f" />
            <button type="button" className="mi icb" aria-label={`${verb} ${node.path}`} data-tip={verb} onClick={() => act(node)}>{icon}</button>
        </div>, <Expand open={expanded} key={`${node.path}/children`}><Branch path={node.path} depth={depth + 1} actions={actions} /></Expand>];
    })}</>;
}

export function BackupTree({ actions }: { actions: TreeActions }) {
    return <div className="pn bp"><h3>Browse</h3><Branch depth={0} actions={actions} /><div style={{ height: 8 }} /></div>;
}
