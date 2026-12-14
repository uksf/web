import { Fragment, useState } from 'react';
import groups from './command-org-training-fixture.json';
import { CommandOrgTrainingForm } from './command-org-training-form';
import './command-org-ranks.css';
import './command-org-training-list.css';

const columns = 'minmax(0,1.5fr) minmax(0,1fr) 110px 150px 64px';

export function CommandOrgTrainingList({ adding = false }: { adding?: boolean }) {
    const [showForm, setShowForm] = useState(adding);
    return <div className="k5" style={{ maxWidth: 1000 }}><div className="pn kt"><div className="kr kh" style={{ gridTemplateColumns: columns }}><span>Training</span><span>Short name</span><span>TeamSpeak</span><span className="nr">Members</span><span /></div>{groups.map(group => <Fragment key={group.name}><div className="bh">{group.name}<small>{group.rows.length}</small><span style={{ flex: 1 }} /><span className="ac">{group.name === 'Aviation' ? <a href="/command/training/add"><i className="mi">add</i></a> : <a className="mi" aria-label={`Add ${group.name} training`} href={`/command/training/add?group=${encodeURIComponent(group.name)}`}>add</a>}</span></div>{showForm && group.name === 'Aviation' ? <CommandOrgTrainingForm fixture={{ name: 'Combat Ready Puma', shortName: 'Puma', teamspeak: '125' }} columns={columns} onSubmit={() => setShowForm(false)} /> : null}{group.rows.map(([name,short,teamspeak,count,width]) => <div className="kr" style={{ gridTemplateColumns: columns }} key={name}><span className="nm">{name}</span><span>{short}</span><span className={teamspeak === 'Not set' ? 'ns' : 'mo'}>{teamspeak}</span><span className="mbar">{width ? <i style={{ width: Number(width) }} /> : null}<span className={`nr${count ? '' : ' n0'}`}>{count}</span></span><span className="ac"><a className="mi" aria-label={`Edit ${name}`} href={`/command/training/edit?name=${encodeURIComponent(String(name))}`}>edit</a>{name === 'Sniper Qualified' ? <a href="/command/training/delete"><i className="mi dlx">delete_outline</i></a> : <a className="mi" aria-label={`Delete ${name}`} href={`/command/training/delete?name=${encodeURIComponent(String(name))}`}>delete_outline</a>}</span></div>)}</Fragment>)}</div></div>;
}
