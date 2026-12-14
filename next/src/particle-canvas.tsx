import { useLayoutEffect, useRef } from 'react';
import boards from './particles.json';
import extra from './sand-extra.json';
import profile from './profile-sand.json';
import applicant from './profile-applicant-sand.json';
import discharged from './profile-discharged-sand.json';
import mine from './profile-mine-sand.json';
import member from './profile-member-sand.json';
import dialog from './profile-dialog-sand.json';
import phoneProfile from './profile-phone-sand.json';
import { paintCanvas, type SandBoard } from './ui/paint';

const sand: Record<string, SandBoard> = { ...boards, ...extra, ...profile, 'applicant-page': applicant.page, 'applicant-band': applicant.band, 'discharged-page': discharged.page, 'discharged-band': discharged.band, 'mine-page': mine.page, 'mine-band': mine.band, 'member-page': member.page, 'member-band': member.band, 'dialog-page': dialog.page, 'dialog-band': dialog.band, 'phone-profile-page': phoneProfile.page, 'phone-profile-band': phoneProfile.band };

export function ParticleCanvas({ board, frame }: { board: string; frame?: { width: number; height: number } }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const data = sand[board];
    useLayoutEffect(() => {
        if (ref.current && data) paintCanvas(ref.current, data);
    }, [board, data]);
    const style = frame ?? (board === 'page' ? { width: 1440, height: 1388 } : undefined);
    return <canvas ref={ref} data-sand={board} width={data.w} height={data.h} aria-hidden="true" style={style} />;
}
