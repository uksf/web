import { sections } from '../../test/manifest';
import { writeHomeBoard } from './home';

const generators: Record<string, (file: string, fixture: string, width: number, height: number) => string> = {
    home: writeHomeBoard,
};

const id = process.argv[2] ?? 'home';
const section = sections.find(item => item.id === id);
const generate = generators[id];
if (!section || !generate) throw new Error(`Unknown section: ${id}`);
for (const board of section.boards) console.log(generate(board.file, board.fixture, board.width, board.height));
