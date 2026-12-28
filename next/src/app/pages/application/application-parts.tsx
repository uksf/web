import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { discordInviteUrl, teamspeakUrl } from './application-data';

export function StepHead({ step, next, bar, title, lead, kicker }: { step?: string; next?: string; bar?: string; title: string; lead?: ReactNode; kicker?: string }) {
    return <>
        {step ? <div className="wb"><span className="k">Application to join UKSF</span><div className="arow"><span className="stp">{step}</span><span className="sp" /><span className="stp">{next}</span></div><div className="bar"><i style={{ width: bar }} /></div></div> : null}
        <div className="stack hd">{kicker ? <span className="k">{kicker}</span> : null}<h1 className="ttl">{title}</h1>{lead ? <p className="lead">{lead}</p> : null}</div>
    </>;
}

export function SignInHint() {
    return <span className="nsi">Already started an application? <Link to="/login" onClick={() => window.localStorage.setItem('auth_redirect_url', '/application')}>Sign in</Link> to continue</span>;
}

export function Help({ note }: { note?: string }) {
    return <>
        {note ? <p className="lead help">{note}</p> : null}
        <p className="lead help">If you need help, contact an SR1 (red R tag) on our <a href={teamspeakUrl}>TeamSpeak (uk-sf.co.uk)</a> or chat with us on <a href={discordInviteUrl} target="_blank" rel="noreferrer">Discord</a></p>
    </>;
}

export function FieldError({ text }: { text?: string }) {
    return text ? <span className="fe" role="alert">{text}</span> : null;
}

type InputProps = { label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string; error?: string; hint?: string; autoComplete?: string; maxLength?: number; disabled?: boolean; placeholder?: string; onBlur?: () => void };

export function TextField({ label, value, onChange, required, type = 'text', error, hint, autoComplete, maxLength, disabled, placeholder, onBlur }: InputProps) {
    const id = useId();
    return <div className="fld">
        <label htmlFor={id}>{label} {required ? <em>*</em> : null}</label>
        <div className={`inp${value ? '' : ' ph'}${error ? ' bad' : ''}`}><input id={id} className="f" type={type} value={value} onChange={event => onChange(event.target.value)} onBlur={onBlur} autoComplete={autoComplete} maxLength={maxLength} disabled={disabled} placeholder={placeholder} aria-invalid={error ? true : undefined} /></div>
        {hint ? <span className="hint">{hint}</span> : null}
        <FieldError text={error} />
    </div>;
}

export function AreaField({ label, value, onChange, required, maxLength, hint, error, placeholder }: InputProps) {
    const id = useId();
    return <div className="fld">
        <label htmlFor={id}>{label} {required ? <em>*</em> : null}</label>
        <div className={`inp ta${value ? '' : ' ph'}${error ? ' bad' : ''}`}><textarea id={id} className="f" value={value} maxLength={maxLength} placeholder={placeholder} onChange={event => onChange(event.target.value)} aria-invalid={error ? true : undefined} /></div>
        {hint ? <span className="hint">{hint}</span> : null}
        <FieldError text={error} />
    </div>;
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
    return <label className="chk"><input type="checkbox" className="vh-input" checked={checked} onChange={event => onChange(event.target.checked)} /><span className={checked ? 'bx on' : 'bx'} aria-hidden="true" />{label}</label>;
}

export function Tiles({ labels, selected, onChange, label }: { labels: readonly string[]; selected: string[]; onChange: (value: string[]) => void; label: string }) {
    const toggle = (item: string) => onChange(selected.includes(item) ? selected.filter(value => value !== item) : [...selected, item]);
    return <div className="tiles" role="group" aria-label={label}>{labels.map(item => <button type="button" key={item} role="checkbox" aria-checked={selected.includes(item)} className={selected.includes(item) ? 'on' : undefined} onClick={() => toggle(item)}>{item}</button>)}</div>;
}

export function Panel({ title, children, className = 'pn grp' }: { title?: string; children: ReactNode; className?: string }) {
    return <section className={className}>{title ? <h3>{title}</h3> : null}{children}</section>;
}
