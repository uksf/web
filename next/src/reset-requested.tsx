import { AuthShell, useBoardWidth } from './auth-shell';

export function ResetRequested({ email, width }: { email: string; width?: number }) {
    const phone = useBoardWidth(width) < 600;
    return <AuthShell phone={phone}><section className={phone ? 'pn stack' : 'fm stack'}><div className="stack"><div><h1 className="ttl">Check your email</h1><p className="lead" /></div><p className="lead sent">If an account exists for <b>{email}</b>, we have sent it a link to reset your password</p><p className="lead" style={{ fontSize: 14 }}>Not there after a few minutes? Check your spam folder</p><a href="/public/sign-in" className="btn q lg wide">Return to sign in</a></div></section></AuthShell>;
}
