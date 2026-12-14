import { LoadingState } from './ui/states';

export function CommunicationsLoading() {
    return <div className="fc"><div className="wb"><div className="acts"><span className="stp">Step 4 of 5</span><span className="sp" /><span className="stp">Next: Steam</span></div><div className="bar"><i style={{ width: '70%' }} /></div></div><div className="stack" style={{ gap: 4 }}><span className="k">Application to join UKSF</span><h1 className="ttl">Communications</h1><p className="lead">Connect the three platforms we use, so your recruitment officer can reach you</p></div><LoadingState compact label="Loading communications" /><p className="lead help" style={{ fontSize: 13, margin: 0 }}>If you need help, contact an SR1 (red R tag) on our <a href={'ts3server:' + '/' + '/uk-sf.co.uk'}>TeamSpeak (uk-sf.co.uk)</a> or chat with us on <a href={'http:' + '/' + '/discord.uk-sf.co.uk'}>Discord</a></p></div>;
}
