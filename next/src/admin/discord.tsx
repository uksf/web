import { discord, discordColour, discordFilters, discordTotal } from './discord-fixture';
import { longDate, shortDate } from './fixture';
import type { Layout } from './frame';
import { Chips, columns, FilterField, Header, Pager, tone } from './logs';

const chips = discordFilters.map(([label, event]): [string, string] => [label, discordColour[event]]);

export function DiscordPage({ layout }: { layout: Layout }) {
    const tablet = layout === 'tablet';
    const template = tablet ? '112px 92px 104px minmax(0,1fr)' : '184px 130px 130px 180px 1fr';
    const names = tablet ? ['Time', 'Event', 'Instigator', 'Message'] : ['Time', 'Event', 'Instigator', 'Instigator ID', 'Message'];
    return <><div className="atb"><FilterField /><Chips items={chips} /><span className="f" /><span className="cnt">{`${discordTotal} entries`}</span></div><div className="pn lt"><Header template={template} names={names} tablet={tablet} />{discord.map(([at, event, who, id, message], index) => {
        const label = <span><span className="mlv" style={tone(discordColour[event])}>{event}</span></span>;
        return tablet
            ? <div className="lr t8" style={columns(template)} key={index}><span><span className="mono">{shortDate(at)}</span></span>{label}<span>{who}</span><span className="t8m">{message}</span></div>
            : <div className="lr" style={columns(template)} key={index}><span><span className="mono">{longDate(at)}</span></span>{label}<span>{who}</span><span><span className="mono">{id}</span></span><span>{message}</span></div>;
    })}<Pager range={`1 – 25 of ${discordTotal}`} /></div></>;
}
