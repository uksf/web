import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom';
import { Home } from './home';
import { Gallery } from './ui/gallery';
import './style.css';
import './ui/button.css';
import './ui/card.css';
import './ui/chip.css';
import './ui/dialog.css';
import './ui/empty.css';
import './ui/field.css';
import './ui/gallery.css';
import './ui/list-detail.css';
import './ui/shell.css';
import './ui/states.css';
import './ui/tabs.css';
import './ui/title.css';

function HomeRoute() {
    const { id } = useParams();
    return <Home id={id} />;
}

void document.fonts.load('16px Archivo');
void document.fonts.load('16px "JetBrains Mono"');
void document.fonts.load('24px "Material Icons"');

createRoot(document.getElementById('root')!).render(
    <BrowserRouter>
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/home/:id" element={<HomeRoute />} />
            <Route path="/_gallery" element={<Gallery />} />
        </Routes>
    </BrowserRouter>,
);
