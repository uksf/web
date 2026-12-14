import type { Root } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { BoardRoutes } from './board-routes';

export function startBoards(root: Root, basename: string) {
    void document.fonts.load('16px Archivo');
    void document.fonts.load('16px "JetBrains Mono"');
    void document.fonts.load('24px "Material Icons"');
    root.render(<BrowserRouter basename={basename}><BoardRoutes /></BrowserRouter>);
}
