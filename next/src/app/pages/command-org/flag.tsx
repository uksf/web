import { useId } from 'react';

const drawn: Record<string, { code: string; name: string }> = {
    GBR: { code: 'gb', name: 'United Kingdom' }, IRL: { code: 'ie', name: 'Ireland' }, CAN: { code: 'ca', name: 'Canada' },
    NLD: { code: 'nl', name: 'Netherlands' }, DEU: { code: 'de', name: 'Germany' }
};

function Stripes({ code }: { code: string }) {
    if (code === 'gb') return <><rect width="30" height="20" fill="#012169" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></>;
    if (code === 'ie') return <><rect width="10" height="20" fill="#169b62" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ff883e" /></>;
    if (code === 'ca') return <><rect width="30" height="20" fill="#fff" /><rect width="7.5" height="20" fill="#d80621" /><rect x="22.5" width="7.5" height="20" fill="#d80621" /><path d="M15 4.5L17 8.5L19.5 7.8L18.4 11.6L20 12.4L15 15.8L10 12.4L11.6 11.6L10.5 7.8L13 8.5Z" fill="#d80621" /></>;
    const dutch = code === 'nl';
    return <><rect width="30" height="7" fill={dutch ? '#ae1c28' : '#000'} /><rect y="7" width="30" height="6" fill={dutch ? '#fff' : '#dd0000'} /><rect y="13" width="30" height="7" fill={dutch ? '#21468b' : '#ffce00'} /></>;
}

export function Flag({ nation }: { nation?: string }) {
    const clipId = useId();
    const known = nation ? drawn[nation.toUpperCase()] : undefined;
    if (!known) return <svg className="fl" width="22" height="22" viewBox="0 0 22 22" role="img" aria-label={nation || 'Nation not set'}><circle cx="11" cy="11" r="10" fill="var(--avatar)" /><text x="11" y="14.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--quiet)">{(nation ?? '').slice(0, 2)}</text></svg>;
    return <svg className="fl" width="22" height="22" viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" role="img" aria-label={known.name}><clipPath id={clipId}><circle cx="15" cy="10" r="10" /></clipPath><g clipPath={`url(#${clipId})`}><Stripes code={known.code} /></g></svg>;
}
