import type { ReactNode } from 'react';

const shapes: Record<string, ReactNode> = {
    'United Kingdom': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="20" fill="#012169" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></g></>,
    'Ireland': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="10" height="20" fill="#169b62" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ff883e" /></g></>,
    'Netherlands': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="7" fill="#ae1c28" /><rect y="7" width="30" height="6" fill="#fff" /><rect y="13" width="30" height="7" fill="#21468b" /></g></>,
    'United States': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="20" fill="#fff" /><rect y="0.00" width="30" height="1.54" fill="#b22234" /><rect y="3.08" width="30" height="1.54" fill="#b22234" /><rect y="6.15" width="30" height="1.54" fill="#b22234" /><rect y="9.23" width="30" height="1.54" fill="#b22234" /><rect y="12.31" width="30" height="1.54" fill="#b22234" /><rect y="15.38" width="30" height="1.54" fill="#b22234" /><rect y="18.46" width="30" height="1.54" fill="#b22234" /><rect width="13" height="10.8" fill="#3c3b6e" /></g></>,
    'Sweden': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="20" fill="#006aa7" /><path d="M11 0V20M0 10H30" stroke="#fecc00" strokeWidth="3.4" /></g></>,
    'Canada': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="20" fill="#fff" /><rect width="7.5" height="20" fill="#d80621" /><rect x="22.5" width="7.5" height="20" fill="#d80621" /><path d="M15 4.5L17 8.5L19.5 7.8L18.4 11.6L20 12.4L15 15.8L10 12.4L11.6 11.6L10.5 7.8L13 8.5Z" fill="#d80621" /></g></>,
    'Norway': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="20" fill="#ba0c2f" /><path d="M11 0V20M0 10H30" stroke="#fff" strokeWidth="5" /><path d="M11 0V20M0 10H30" stroke="#00205b" strokeWidth="2.4" /></g></>,
    'Germany': <><clipPath id="fc"><circle cx="15" cy="10" r="10" /></clipPath><g clipPath="url(#fc)"><rect width="30" height="7" fill="#000" /><rect y="7" width="30" height="6" fill="#dd0000" /><rect y="13" width="30" height="7" fill="#ffce00" /></g></>,
};

export function Flag({ country }: { country: string }) {
    return <svg className="fl" width="22" height="22" viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" role="img" aria-label={country}>{shapes[country]}</svg>;
}

export function UkFlag() {
    return <Flag country="United Kingdom" />;
}
