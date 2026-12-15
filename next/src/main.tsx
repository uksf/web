import { createRoot } from 'react-dom/client';

const boardsBase = '/__boards';
const sandLab = '/__sand';
const root = createRoot(document.getElementById('root')!);

if (import.meta.env.DEV && window.location.pathname.startsWith(boardsBase)) {
    void import('./boards/start-boards').then(module => module.startBoards(root, boardsBase));
} else if (import.meta.env.DEV && window.location.pathname.startsWith(sandLab)) {
    void import('./ui/sand-lab').then(module => module.startSandLab(root));
} else {
    void import('./app/start').then(module => module.startApp(root));
}
