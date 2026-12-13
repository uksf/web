import { home } from '../home-fixture';
import { Button } from './home-button';

const fundingStates = {
    short: { raised: home.funding.raised, percent: home.funding.percent, width: home.funding.percent, note: `Covered by members · ${home.funding.remaining}`, ok: false },
    start: { raised: '£10', percent: '10%', width: '10%', note: 'Covered by members · 29 days left', ok: false },
    met: { raised: '£100', percent: '100%', width: '100%', note: '14 of you covered December. Thanks!', ok: true },
    over: { raised: '£123', percent: '123%', width: '100%', note: '17 of you covered December. Thanks!', ok: true },
};

export function Funding({ state = 'short' }: { state?: keyof typeof fundingStates }) {
    const card = fundingStates[state];
    return <div className={card.ok ? 'pn fd ok' : 'pn fd'}><h2>Server funding</h2><div className="fv"><b>{card.raised}</b><span>{`of ${home.funding.target} this month`}</span><i>{card.percent}</i></div><div className="fb"><s style={{ width: card.width }} /></div><div className="fm"><small>{card.note}</small><Button quiet><svg className="pp" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z" /></svg>Donate</Button></div></div>;
}
