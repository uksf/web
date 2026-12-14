import type { ReactNode } from 'react';
import { ButtonLink, CampaignBody, Facts, Icon, PickerBar } from './ops-missions-bits';
import { Warno } from './ops-missions-mission';
import { operationCrumbs } from './ops-missions-operation';
import type { WarnoBlock } from './ops-missions-warno';

export type IntelPage = { title: string; mission: string; added: string; body: WarnoBlock[] };

export function IntelDetail({ intel, dialog }: { intel: IntelPage; dialog?: ReactNode }) {
    return (
        <CampaignBody dialog={dialog}>
            <PickerBar crumbs={operationCrumbs('Iron Wake', intel.mission)} />
            <div className="pn trd full">
                <div className="ch">
                    <a className="b3" href="Ops-08-Mission.dc.html" title={`Back to ${intel.mission}`}><Icon name="arrow_back" /></a>
                    <b className="h2x">{intel.title}</b><span className="f" />
                    <ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-49-Edit-intel.dc.html" />
                    <a className="b3" href="Ops-48-Intel-delete.dc.html" aria-label="Delete intel page"><Icon name="delete_outline" className="dlx" /></a>
                </div>
                <Facts items={[['menu_book', `Intel for ${intel.mission}`], ['event', intel.added]]} />
                <Warno blocks={intel.body} />
            </div>
        </CampaignBody>
    );
}
