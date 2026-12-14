import type { ReactNode } from 'react';
import { useState } from 'react';
import { Select } from './ui/select';

const href = (protocol: string, host: string) => `${protocol}:${'/'.repeat(2)}${host}`;

export function Flag() {
    return <svg className="fl" width="24" height="16" viewBox="0 0 30 20" preserveAspectRatio="none" role="img" aria-label="United Kingdom"><rect width="30" height="20" fill="#012169" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" /><path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" /><path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" /></svg>;
}

export function StepHead({ step, next, bar, title, lead }: { step: string; next: string; bar: string; title: string; lead?: string }) {
    return <><div className="wb"><div className="acts"><span className="stp">{step}</span><span className="sp" /><span className="stp">{next}</span></div><div className="bar"><i style={{ width: bar }} /></div></div><div className="stack" style={{ gap: 4 }}><span className="k">Application to join UKSF</span><h1 className="ttl">{title}</h1>{lead ? <p className="lead">{lead}</p> : null}</div></>;
}

export function Help({ note }: { note?: string }) {
    return <>{note ? <p className="lead help" style={{ fontSize: 13, margin: 0 }}>{note}</p> : null}<p className="lead help" style={{ fontSize: 13, margin: 0 }}>If you need help, contact an SR1 (red R tag) on our <a href={href('ts3server', 'uk-sf.co.uk')}>TeamSpeak (uk-sf.co.uk)</a> or chat with us on <a href={href('http', 'discord.uk-sf.co.uk')}>Discord</a></p></>;
}

export function TextField({ label, value, required, type = 'text', warn }: { label: string; value: string; required?: boolean; type?: string; warn?: boolean }) {
    return <div className="fld"><label className={warn ? 'warn' : undefined}>{label} {required ? <em>*</em> : null}</label><div className="inp"><input className="f" type={type} defaultValue={value} aria-label={label} /></div></div>;
}

export function AreaField({ label, value, placeholder, required }: { label: string; value?: string; placeholder?: string; required?: boolean }) {
    const empty = placeholder !== undefined && value === undefined;
    return <div className="fld"><label>{label} {required ? <em>*</em> : null}</label><div className={empty ? 'inp ph ta' : 'inp ta'}>{empty ? <textarea className="f" placeholder={placeholder} aria-label={label} /> : <textarea className="f" defaultValue={value} aria-label={label} />}</div></div>;
}

export function Choice({ label, value, content, required }: { label: string; value: string; content: ReactNode; required?: boolean }) {
    return <div className="fld"><label>{label} {required ? <em>*</em> : null}</label><Select className="inp" label={label} value={value} onChange={() => undefined} options={[{ value, label: value, content }]} /></div>;
}

export function DateField() {
    return <div className="fld"><label>Date of Birth <em>*</em></label><div className="dob">{([['Day', '14', ''], ['Month', '03', ''], ['Year', '1995', ' y']] as const).map(([name, value, extra]) => <div className="dp" key={name}><small>{name}</small><div className={`inp${extra}`}><span><input aria-label={name} defaultValue={value} /></span></div></div>)}</div></div>;
}

export function Check({ label, checked = false }: { label: string; checked?: boolean }) {
    const [on, setOn] = useState(checked);
    const toggle = () => setOn(value => !value);
    return <span className="chk" role="checkbox" aria-checked={on} tabIndex={0} onClick={toggle} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); toggle(); } }}><span className={on ? 'bx on' : 'bx'} />{label}</span>;
}

export function Tiles({ labels, selected }: { labels: string[]; selected: string[] }) {
    const [on, setOn] = useState(selected);
    const toggle = (label: string) => setOn(current => current.includes(label) ? current.filter(item => item !== label) : [...current, label]);
    return <div className="tiles">{labels.map(label => <span key={label} role="checkbox" aria-checked={on.includes(label)} tabIndex={0} className={on.includes(label) ? 'on' : undefined} onClick={() => toggle(label)} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); toggle(label); } }}>{label}</span>)}</div>;
}
