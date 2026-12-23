import { useId, type ReactNode } from 'react';
import { countryFlag, countryName } from '../core/countries';

const shapes: Record<string, ReactNode> = {
    'United Kingdom': <><rect width="30" height="20" fill="#012169" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></>,
    'Ireland': <><rect width="10" height="20" fill="#169b62" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ff883e" /></>,
    'Netherlands': <><rect width="30" height="7" fill="#ae1c28" /><rect y="7" width="30" height="6" fill="#fff" /><rect y="13" width="30" height="7" fill="#21468b" /></>,
    'United States': <><rect width="30" height="20" fill="#fff" /><rect y="0.00" width="30" height="1.54" fill="#b22234" /><rect y="3.08" width="30" height="1.54" fill="#b22234" /><rect y="6.15" width="30" height="1.54" fill="#b22234" /><rect y="9.23" width="30" height="1.54" fill="#b22234" /><rect y="12.31" width="30" height="1.54" fill="#b22234" /><rect y="15.38" width="30" height="1.54" fill="#b22234" /><rect y="18.46" width="30" height="1.54" fill="#b22234" /><rect width="13" height="10.8" fill="#3c3b6e" /></>,
    'Sweden': <><rect width="30" height="20" fill="#006aa7" /><path d="M11 0V20M0 10H30" stroke="#fecc00" strokeWidth="3.4" /></>,
    'Canada': <><rect width="30" height="20" fill="#fff" /><rect width="7.5" height="20" fill="#d80621" /><rect x="22.5" width="7.5" height="20" fill="#d80621" /><path d="M15 4.5L17 8.5L19.5 7.8L18.4 11.6L20 12.4L15 15.8L10 12.4L11.6 11.6L10.5 7.8L13 8.5Z" fill="#d80621" /></>,
    'Norway': <><rect width="30" height="20" fill="#ba0c2f" /><path d="M11 0V20M0 10H30" stroke="#fff" strokeWidth="5" /><path d="M11 0V20M0 10H30" stroke="#00205b" strokeWidth="2.4" /></>,
    'Germany': <><rect width="30" height="7" fill="#000" /><rect y="7" width="30" height="6" fill="#dd0000" /><rect y="13" width="30" height="7" fill="#ffce00" /></>,
};

export function Flag({ nation }: { nation?: string | null }) {
    const clipId = useId();
    const country = countryName(nation) || 'Nation not set';
    const file = countryFlag(nation);
    const shape = shapes[country] ?? (file ? <image href={`/flags/${file}.svg`} width="30" height="20" preserveAspectRatio="xMidYMid slice" /> : null);
    if (shape) {
        return <svg className="fl" width="22" height="22" viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" role="img" aria-label={country}><clipPath id={clipId}><circle cx="15" cy="10" r="10" /></clipPath><g clipPath={`url(#${clipId})`}>{shape}</g></svg>;
    }
    return <svg className="fl" width="22" height="22" viewBox="0 0 22 22" role="img" aria-label={country}><circle cx="11" cy="11" r="10" fill="var(--avatar)" /><text x="11" y="14.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--quiet)">{nation?.slice(0, 2).toUpperCase()}</text></svg>;
}

export function UkFlag() {
    return <Flag nation="GBR" />;
}
