import type { BackupEntry } from './backup-entries';
import type { TreeNode } from './backup-tree';

const windowsPath = (path: string) => path.includes('\\');

export function samePath(left: string, right: string) {
    const win = windowsPath(left) || windowsPath(right);
    const normalize = (path: string) => (win ? path.toLowerCase() : path).replace(win ? /\\+$/ : /\/+$/, '');
    return normalize(left) === normalize(right);
}

export function childOf(parent: string, child: string) {
    const win = windowsPath(parent) || windowsPath(child);
    const base = (win ? parent.toLowerCase() : parent).replace(win ? /\\+$/ : /\/+$/, '');
    const next = win ? child.toLowerCase() : child;
    return next.startsWith(`${base}${win ? '\\' : '/'}`);
}

const directChild = (parent: string, child: string) => {
    if (!childOf(parent, child)) return false;
    const win = windowsPath(parent) || windowsPath(child);
    const base = (win ? parent.toLowerCase() : parent).replace(win ? /\\+$/ : /\/+$/, '');
    const next = win ? child.toLowerCase() : child;
    return !next.slice(base.length + 1).includes(win ? '\\' : '/');
};

const matchesName = (pattern: string, path: string) => {
    const name = path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? '';
    if (!pattern.trim() || !name.trim()) return false;
    const source = `^${[...pattern].map(char => char === '*' ? '.*' : char === '?' ? '.' : char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('')}$`;
    return new RegExp(source, 'i').test(name);
};

const included = (entry: BackupEntry, path: string) => entry.includePatterns.length === 0 || entry.includePatterns.some(pattern => matchesName(pattern, path));

export function excludesPath(entry: BackupEntry, rule: string, path: string) {
    if (!/[\\/]/.test(rule) && /[*?]/.test(rule)) {
        const pattern = rule.split('').map(char => char === '*' ? '.*' : char === '?' ? '.' : char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
        const names = path.slice(entry.path.length).split(/[\\/]+/).filter(Boolean);
        return names.some(name => new RegExp(`^${pattern}$`, 'i').test(name));
    }
    return samePath(rule, path) || childOf(rule, path);
}

export function reaches(entry: BackupEntry, node: TreeNode) {
    if (samePath(entry.path, node.path)) return true;
    if (!childOf(entry.path, node.path)) return false;
    return entry.recursive || (!node.isDirectory && directChild(entry.path, node.path) && included(entry, node.path));
}

export function covered(entry: BackupEntry, node: TreeNode) {
    if (!entry.enabled || !reaches(entry, node)) return false;
    if (samePath(entry.path, node.path)) return true;
    if (entry.excludes.some(rule => excludesPath(entry, rule, node.path))) return false;
    return node.isDirectory || included(entry, node.path);
}

export function restoreBlock(entry: BackupEntry, node: TreeNode): string | undefined {
    const next = { ...entry, enabled: true, excludes: entry.excludes.filter(rule => !excludesPath(entry, rule, node.path)) };
    if (covered(next, node)) return undefined;
    const kept = entry.includePatterns.join(', ');
    return kept
        ? `${node.path} cannot be restored. ${entry.path} only keeps ${kept}.`
        : `${node.path} cannot be restored by changing ${entry.path}.`;
}
