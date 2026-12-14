import { createRoot } from 'react-dom/client';

const boardsBase = '/__boards';
const root = createRoot(document.getElementById('root')!);

if (import.meta.env.DEV && window.location.pathname.startsWith(boardsBase)) {
    void import('./boards/start-boards').then(module => module.startBoards(root, boardsBase));
} else {
    void import('./app/start').then(module => module.startApp(root));
}
