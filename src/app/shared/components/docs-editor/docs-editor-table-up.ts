import Quill from 'quill';
import TableUp, { TableMenuSelect, TableResizeLine, TableSelection, defaultCustomSelect } from 'quill-table-up';

Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true);

const tableOptions = { full: true, fullSwitch: false };

export function editorModules(toolbar: unknown[]) {
    return {
        toolbar: [...toolbar, [{ [TableUp.toolName]: [] }]],
        [TableUp.moduleName]: {
            ...tableOptions,
            customSelect: defaultCustomSelect,
            modules: [{ module: TableSelection }, { module: TableMenuSelect }, { module: TableResizeLine }]
        }
    };
}

export const viewerModules = { [TableUp.moduleName]: tableOptions };
