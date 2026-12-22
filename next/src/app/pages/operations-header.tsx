import { Link } from 'react-router-dom';
import { useAuthState } from '../../core/auth-context';
import { PageHeader } from '../../ui/page-header';
import { usePhone } from '../shell/use-phone';

const tabs = ['Campaigns', 'AAR', 'Missions', 'NPCs', 'Servers'] as const;

export function OperationsHeader({ active }: { active: typeof tabs[number] }) {
    const { permissions } = useAuthState();
    const phone = usePhone();
    const visible = tabs.filter(name => name === 'Campaigns' || name === 'AAR' ||
        (permissions.includes('SERVERS') && (name !== 'NPCs' || permissions.includes('SUPERADMIN'))));
    return <PageHeader title="Operations" tabs={<nav className="p1tabs" aria-label="Operations">
        {phone ? <span className="tfd l" aria-hidden="true"><i className="mi">chevron_left</i></span> : null}
        {visible.map(name => <Link to={`/operations/${name.toLowerCase()}`} className={name === active ? 'on' : ''}
            aria-current={name === active ? 'page' : undefined} key={name}>{name}</Link>)}
        {phone ? <span className="tfd" aria-hidden="true"><i className="mi">chevron_right</i></span> : null}
    </nav>} />;
}
