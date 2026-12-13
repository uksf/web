import { type CSSProperties } from 'react';
import { events } from '../home-fixture';

export function Week({ quietSaturday = false }: { quietSaturday?: boolean }) {
    const days = quietSaturday ? events.map(event => event.day === 'Sat 7' ? { day: 'Sat 7' } : event) : events;
    return <div className="pn"><h2>The week ahead</h2><div className="tls">{days.map(event => <div key={event.day} className={`tl${event.name ? '' : ' empty'}${event.today ? ' today' : ''}`} style={event.colour ? { '--kc': event.colour } as CSSProperties : undefined}><span className="d">{event.day}</span><i className="pt" /><span className="n">{event.name ? <><b>{event.name}</b><small>{event.detail}</small></> : 'Nothing on'}</span></div>)}</div></div>;
}
