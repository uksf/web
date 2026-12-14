import { sections } from '../../test/manifest';
import { writeDialogBoard } from './dialogs';
import { writeHomeBoard } from './home';
import { writePublicBoard } from './public';
import { writeApplyBoard } from './apply';
import { writeInfoBoard } from './info';
import { writePersonnelBoard } from './personnel';
import { writeRecBoard } from './rec';
import { writeUnitsBoard } from './units';
import { writeAdminBoard } from './admin';
import { writeCommandRequestsBoard } from './command-requests';
import { writeCommandOrgBoard } from './command-org';
import { writeModpackBoard } from './modpack';
import { writeOpsServersBoard } from './ops-servers';
import { writeOpsMissionsBoard } from './ops-missions';

const generators: Record<string, (file: string, fixture: string, width: number, height: number) => string> = {
    home: writeHomeBoard,
    public: writePublicBoard,
    apply: writeApplyBoard,
    profile: writeHomeBoard,
    dialogs: writeDialogBoard,
    info: writeInfoBoard,
    personnel: writePersonnelBoard,
    recruitment: writeRecBoard,
    units: writeUnitsBoard,
    admin: writeAdminBoard,
    'command-requests': writeCommandRequestsBoard,
    'command-org': writeCommandOrgBoard,
    modpack: writeModpackBoard,
    'ops-servers': writeOpsServersBoard,
    'ops-missions': writeOpsMissionsBoard,
};

const id = process.argv[2] ?? 'home';
const section = sections.find(item => item.id === id);
const generate = generators[id];
if (!section || !generate) throw new Error(`Unknown section: ${id}`);
for (const board of section.boards) console.log(generate(board.file, board.fixture, board.width, board.height));
