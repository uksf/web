import { defaultModules } from 'ngx-quill/config';
import type Quill from 'quill';
import { pasteTextTables } from './docs-editor-table-paste';

export interface DocsEditorModules {
    editor: Record<string, unknown>;
    viewer: Record<string, unknown>;
}

const baseToolbar = (defaultModules.toolbar as unknown[]).filter((group) => !(Array.isArray(group) && group.includes('table')));

export async function loadDocsEditorModules(): Promise<DocsEditorModules> {
    const tableUp = await import('./docs-editor-table-up');
    return { editor: tableUp.editorModules(baseToolbar), viewer: tableUp.viewerModules };
}

export function setUpDocsEditor(quill: Quill) {
    pasteTextTables(quill);
}
