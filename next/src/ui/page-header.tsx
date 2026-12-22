import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { usePhone } from '../app/shell/use-phone';
import './page-header.css';

export function PageHeader({ title, tabs, actions }: { title: string; tabs: ReactNode; actions?: ReactNode }) {
    const phone = usePhone();
    const row = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        if (phone) return;
        const nav = row.current?.querySelector('nav');
        if (!(nav instanceof HTMLElement)) return;
        const update = () => {
            const hiddenLeft = nav.scrollLeft > 1;
            const hiddenRight = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
            nav.classList.toggle('fade-left', hiddenLeft);
            nav.classList.toggle('fade-right', hiddenRight);
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(nav);
        nav.addEventListener('scroll', update);
        return () => { observer.disconnect(); nav.removeEventListener('scroll', update); };
    });
    if (phone) return <>
        <div className="ph"><div><h1>{title}</h1></div></div>
        {tabs}
    </>;
    return <div className="phr" ref={row}>
        <div className="ph"><div><h1>{title}</h1></div>{actions}</div>
        {tabs}
    </div>;
}
