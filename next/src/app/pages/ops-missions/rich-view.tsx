import { useEffect, useRef } from 'react';
import 'quill/dist/quill.core.css';
import 'quill-table-up/index.css';
import { loadEditor } from '../../../ui/load-editor';
import type { RichText } from '../../../ui/rich-text-editor';

export function parseRichText(value: string | null | undefined): RichText {
    if (!value) return { ops: [] };
    try {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed)) return { ops: parsed };
        if (parsed && typeof parsed === 'object' && 'ops' in parsed && Array.isArray(parsed.ops)) return { ops: parsed.ops };
    } catch {
        return { ops: [{ insert: `${value}\n` }] };
    }
    return { ops: [{ insert: `${value}\n` }] };
}

export const storeRichText = (value: RichText | undefined) => value && value.ops.some(op => typeof op.insert !== 'string' || op.insert.trim()) ? JSON.stringify(value) : '';

export function richTextPlain(value: string | null | undefined): string {
    return parseRichText(value).ops.map(op => typeof op.insert === 'string' ? op.insert : '').join('').replace(/\s+/g, ' ').trim();
}

export function RichView({ value, className, label }: { value: string; className?: string; label?: string }) {
    const host = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let dead = false;
        void loadEditor(() => dead ? null : host.current).then(loaded => {
            const node = host.current;
            if (dead || !node || !loaded) return;
            const { Quill, TableUp } = loaded;
            Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true);
            const mount = document.createElement('div');
            node.replaceChildren(mount);
            const quill = new Quill(mount, { readOnly: true, modules: { toolbar: false, [TableUp.moduleName]: { full: true } } });
            quill.setContents(parseRichText(value).ops, 'silent');
            mount.classList.remove('ql-container');
            quill.root.removeAttribute('contenteditable');
            quill.root.removeAttribute('tabindex');
            node.dataset.ready = 'true';
        });
        return () => { dead = true; };
    }, [value, className]);
    return <div className={className ? `rich-view ${className}` : 'rich-view'} role="document" aria-label={label} ref={host} data-testid="rich-view" />;
}
