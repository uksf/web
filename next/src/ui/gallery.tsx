import { useState } from 'react';
import { Button } from './button';
import { Select } from './select';
import { Card } from './card';
import { Chip } from './chip';
import { Dialog } from './dialog';
import { EmptyState } from './empty';
import { Field } from './field';
import { ListDetail } from './list-detail';
import { Header, PhoneTabBar, SideNav } from './shell';
import { LoadFailed, LoadingState, NotFound } from './states';
import { Tabs } from './tabs';
import { PageTitle } from './title';

const nav = [
    { icon: 'home', label: 'Home' },
    { icon: 'public', label: 'Operations' },
    { icon: 'people', label: 'Personnel' },
    { icon: 'build', label: 'Modpack' },
    { icon: 'menu', label: 'More' },
];

const sectionTabs = ['Campaigns', 'Operation', 'Roster', 'LOAs', 'Requests', 'History', 'Members', 'Units', 'Ranks', 'Roles', 'Training'];

export function Gallery() {
    const [country, setCountry] = useState('gb');
    return (
        <main className="ui-gallery" data-testid="gallery">
            <section>
                <h2>Buttons</h2>
                <Button variant="hero">Read the WARNO</Button>
                <Button>Save</Button>
                <Button variant="quiet">Donate</Button>
                <Button variant="danger">Delete</Button>
                <Button variant="danger-fill">Delete operation</Button>
            </section>
            <section>
                <h2>Shell</h2>
                <Header organisation="United Kingdom Special Forces" initials="JH"><a className="ui-bell" href="#bell">notifications_none</a></Header>
                <div className="ui-gallery-row">
                    <SideNav items={nav} active="Home" />
                    <PhoneTabBar items={nav} active="Home" />
                </div>
            </section>
            <section>
                <h2>Title and toolbar</h2>
                <PageTitle kicker="Operations" title="Campaigns" toolbar={<><Button>New campaign</Button><Button variant="quiet">Filter</Button></>} />
            </section>
            <section>
                <h2>Card, chip, field</h2>
                <Card title="Action needed"><Chip kind="count">2</Chip><Chip kind="state" tone="pending">Pending</Chip><Chip kind="square" tone="gold" icon="military_tech">Rank</Chip></Card>
                <Field label="Callsign" value="Hartley" />
                <Field label="Password" type="password" error="Password does not match" />
                <Select className="ui-select-demo" label="Country" value={country} onChange={setCountry} options={[{ value: 'gb', label: 'United Kingdom' }, { value: 'fr', label: 'France' }, { value: 'de', label: 'Germany' }]} />
            </section>
            <section>
                <h2>Tabs</h2>
                <div className="ui-gallery-tabs">
                    <Tabs tabs={sectionTabs} active="Training" />
                </div>
            </section>
            <section>
                <h2>List and detail</h2>
                <ListDetail items={[]} selected={undefined} empty={<EmptyState kind="none" title="Nothing yet" detail="Add the first server" />} />
            </section>
            <section>
                <h2>Empty</h2>
                <EmptyState kind="none" title="Nothing yet" detail="No operations have been added" />
                <EmptyState kind="filter" title="No matches" detail="Nothing matches this filter" />
                <EmptyState kind="unavailable" title="Unavailable" detail="This record cannot be opened" />
            </section>
            <section>
                <h2>States</h2>
                <LoadingState label="Loading communications" />
                <LoadFailed title="The servers did not load" detail="Your connection or the API did not answer" actions={<><Button variant="quiet">Reload the page</Button><Button>Try again</Button></>} />
                <NotFound title="Campaign not found" detail="The campaign may have been deleted, or the link is wrong" action={<Button variant="quiet">All campaigns</Button>} />
            </section>
            <section className="ui-gallery-dialog">
                <h2>Dialog</h2>
                <Dialog title="Delete operation" actions={<><Button variant="quiet">Cancel</Button><Button variant="danger-fill">Delete operation</Button></>}>
                    This removes the operation and its missions.
                </Dialog>
            </section>
        </main>
    );
}
