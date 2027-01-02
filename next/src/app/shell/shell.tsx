import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuthState } from '../../core/auth-context';
import { MessageHost } from '../messages';
import { isSelected, navItems, phoneTabs, type NavItem } from './nav-items';
import { NavIcon } from './nav-icons';
import { Notifications } from './notifications';
import { ProfileMenu, ViewingTag } from './profile-menu';
import { Sand } from '../../ui/sand';
import { FeedbackTrigger } from './feedback-gate';
import { Tooltips } from './tooltips';
import { RefreshNotice } from './refresh-notice';
import { UpdateBanner } from './update-banner';
import { useScrollToTop } from './scroll-page';
import { usePhone } from './use-phone';
import './shell.css';
import '../../ui/scroll-own.css';

function GuestActions() {
    const { permissions } = useAuthState();
    const { pathname } = useLocation();
    const signIn = permissions.includes('UNLOGGED') && pathname !== '/login' ? <Link className="btn q sm" to="/login">Sign in</Link> : null;
    const apply = (permissions.includes('UNLOGGED') || permissions.includes('CONFIRMED')) && pathname !== '/application' ? <Link className="btn sm" to="/application">Apply</Link> : null;
    return <>{signIn}{apply}</>;
}

function Rail({ items }: { items: NavItem[] }) {
    const { pathname } = useLocation();
    return <nav className="vh-n" aria-label="Sections" data-testid="side-nav">{items.map(item => <NavLink key={item.to} to={item.to} className={isSelected(item, pathname) ? 'on' : ''}><NavIcon name={item.icon} />{item.label}</NavLink>)}</nav>;
}

function TabBar({ items }: { items: NavItem[] }) {
    const { pathname } = useLocation();
    const [more, setMore] = useState(false);
    const { tabs, more: extra } = phoneTabs(items);
    useEffect(() => setMore(false), [pathname]);
    const extraOn = extra.some(item => isSelected(item, pathname));
    return <>
        {more ? <nav className="app-more" aria-label="More sections">{extra.map(item => <Link key={item.to} to={item.to} className={isSelected(item, pathname) ? 'on' : ''}><NavIcon name={item.icon} />{item.label}</Link>)}</nav> : null}
        <nav className="tb" aria-label="Sections" data-testid="tab-bar">
            {tabs.map(item => <Link key={item.to} to={item.to} className={isSelected(item, pathname) ? 'on' : ''}><NavIcon name={item.icon} /><span>{item.label}</span></Link>)}
            {extra.length ? <button type="button" className={more || extraOn ? 'on' : ''} aria-expanded={more} onClick={() => setMore(!more)}><NavIcon name="more" /><span>More</span></button> : null}
        </nav>
    </>;
}

export function Shell() {
    const phone = usePhone();
    const { account, permissions } = useAuthState();
    const items = navItems(permissions, account);
    const guest = permissions.includes('UNLOGGED');
    useScrollToTop(useLocation().pathname);
    if (phone) {
        return <div className={guest ? 'vp app-shell guest' : 'vp app-shell'} data-testid="shell" data-px-host>
            <div className="fx"><Sand name={guest ? 'page-out' : 'page-phone'} className="app-sand" /></div>
            <div className="gr" />
            <header className="vp-h" data-testid="header"><Link to="/home" className="app-brand" aria-label="UKSF home"><span className="img-logo" role="img" aria-label="UKSF crest" /><span className="t">UKSF</span></Link><span className="f" /><ViewingTag phone /><UpdateBanner compact /><GuestActions /><Notifications phone /><ProfileMenu phone /></header>
            <main className="vp-c app-main" id="main"><Outlet /></main>
            <TabBar items={items} />
            <RefreshNotice />
            <FeedbackTrigger key="feedback" />
            <Tooltips />
            <MessageHost />
        </div>;
    }
    return <div className="vh app-shell" data-testid="shell" data-px-host>
        <div className="fx"><Sand name="page" className="app-sand" /></div>
        <div className="gr" />
        <header className="vh-h" data-testid="header"><Link to="/home" className="app-brand"><span className="img-logo" role="img" aria-label="UKSF crest" /><span className="t">United Kingdom Special Forces</span></Link><span className="f" /><ViewingTag phone={false} /><UpdateBanner compact={false} /><GuestActions /><Notifications phone={false} /><ProfileMenu phone={false} /></header>
        <div className="vh-b"><Rail items={items} /><main className="app-main" id="main"><Outlet /></main></div>
        <RefreshNotice />
        <FeedbackTrigger key="feedback" />
        <Tooltips />
        <MessageHost />
    </div>;
}
