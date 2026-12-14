import { useLayoutEffect, useRef } from 'react';
import { InfoAreas } from './info-areas';
import { paintCanvas } from './ui/paint';
import sand from './info-phone-sand.json';
import docsSand from './info-phone-docs-sand.json';
import documentSand from './info-phone-document-sand.json';
import boardsSand from './info-phone-boards-sand.json';
import { Boards } from './info-boards';
import kanbanSand from './info-phone-kanban-sand.json';
import { Kanban } from './info-kanban';
import cardSand from './info-phone-card-sand.json';
import { CardDetails } from './info-card';
import { InfoPhoneDocs } from './info-phone-docs';

const tabs = [['home', 'Home', '/home'], ['public', 'Ops', '/operations'], ['people', 'Personnel', '/personnel'], ['build', 'Modpack', '/modpack'], ['menu', 'More', '/information']];

export function InfoPhone({ docs = false, document = false, boards = false, kanban = false, card = false }: { docs?: boolean; document?: boolean; boards?: boolean; kanban?: boolean; card?: boolean }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const particles = card ? cardSand.page : kanban ? kanbanSand.page : boards ? boardsSand.page : document ? documentSand.page : docs ? docsSand.page : sand.page;
    const height = particles.h;
    useLayoutEffect(() => { if (canvas.current) paintCanvas(canvas.current, particles); }, [particles]);
    return <div className="vp info info-phone" style={{ height }}><div className="fx"><canvas ref={canvas} data-sand="page" width={375} height={height} style={{ width: 375, height }} aria-hidden="true" /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 30, height: 30, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">UKSF</span><span className="f" /><a href="/home/notifications" className="ic">notifications_none</a><a href="/home/profile" className="av">JH</a></div><main className="pg">{kanban ? <Kanban phone /> : boards ? <Boards /> : docs ? <InfoPhoneDocs document={document} /> : <InfoAreas />}</main><nav className="tbp">{tabs.map(([icon, label, href]) => <a href={href} className={label === 'More' ? 'on' : ''} key={label}><span className="i">{icon}</span><span>{label}</span></a>)}</nav>{card && <CardDetails phone />}</div>;
}
