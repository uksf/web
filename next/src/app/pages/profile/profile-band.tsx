import { useLayoutEffect, useRef } from 'react';
import mine from '../../../profile-mine-sand.json';
import phoneSand from '../../../profile-phone-sand.json';
import { Flag } from '../../../ui/flag';
import { paintCanvas } from '../../../ui/paint';
import { longDate, membership, nationName, serviceEvents, type DischargeCollection, type ProfileAccount } from './profile-data';

function BandSand({ phone }: { phone: boolean }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = phone ? phoneSand.band : mine.band;
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} width={board.w} height={board.h} aria-hidden="true" />;
}

function dischargeLine(account: ProfileAccount, discharges: DischargeCollection | undefined): string | null {
    const latest = discharges?.discharges.slice().sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    const timestamp = latest?.timestamp ?? serviceEvents(account.serviceRecord).find(event => event.kind === 'k-dis')?.timestamp;
    if (!timestamp) return latest?.reason ?? null;
    return latest?.reason ? `Discharged ${longDate(timestamp)} · ${latest.reason}` : `Discharged ${longDate(timestamp)}`;
}

export function ProfileBand({ account, phone, discharges }: { account: ProfileAccount; phone: boolean; discharges?: DischargeCollection }) {
    const state = account.membershipState;
    const name = [account.firstname, account.lastname].filter(Boolean).join(' ') || account.displayName || '';
    const country = nationName(account.nation);
    const kicker = state === membership.member ? account.rank : state === membership.discharged ? 'Discharged' : 'Candidate';
    const sub = state === membership.member ? [account.unitAssignment, account.roleAssignment].filter(Boolean).join(' · ') : null;
    const discharged = state === membership.discharged ? dischargeLine(account, discharges) : null;
    return <section className="pn band" data-testid="profile-band">
        <BandSand phone={phone} />
        <div className="scrim" />
        <div className="btx"><div className="id">
            {country ? <span className="flw"><Flag country={country} /></span> : null}
            <div>
                {kicker ? <div className={state === membership.discharged ? 'k dis' : 'k'}>{kicker}</div> : null}
                <h1>{name}</h1>
                {sub ? <div className="sub">{sub}</div> : null}
                {discharged ? <p className="dsb">{discharged}</p> : null}
            </div>
        </div></div>
    </section>;
}
