import type { ReactNode } from 'react';
import { opsBoard } from './ops-missions-boards';
import { CampaignDetail, CampaignList, CampaignsEmpty, NextMission } from './ops-missions-campaigns';
import { hollowCrown, ironWake, ironWake2, ironWake3, ironWake5, kestrel } from './ops-missions-fixture';
import { OperationDetail } from './ops-missions-operation';
import { MissionDetail } from './ops-missions-mission';
import { anvilIntel, ironWake3Draft, ironWake3PhoneDraft, ironWake3Warno } from './ops-missions-warno';
import { IntelDetail } from './ops-missions-intel';
import { OpsFrame, OpsPhoneFrame } from './ops-shell';
import { CampaignForm, IntelForm, MissionForm, OperationForm, PhoneMissionForm } from './ops-missions-forms';
import { PhoneCampaign, PhoneIntelPage, PhoneMission, PhoneMissionFiles, PhoneOperation } from './ops-missions-phone';
import { activeFiles } from './ops-missions-files-fixture';
import { ConfirmOverlay, DeleteDialog } from './ops-missions-bits';
import { AfterActionReplays, MissionFiles, MissionFilesArchived, MissionFilesDelete, MissionFilesDrop, MissionFilesGrouped, MissionFilesNoMatch, MissionFilesScrolled } from './ops-missions-files-pages';
import { variants } from './ops-missions-variants';
import './ui/ops-missions-campaign.css';
import './ui/ops-missions-list.css';
import './ui/ops-missions-phone.css';

const pages: Record<string, () => ReactNode> = {
    'Ops-01-Campaigns': () => <CampaignDetail campaign={kestrel} editable lead={<NextMission />} />,
    'Ops-02-Campaign': () => <CampaignList />,
    'Ops-34-Campaigns-empty': () => <CampaignsEmpty />,
    'Ops-35-Campaign-not-found': () => <CampaignsEmpty missing />,
    'Ops-36-Campaign-past': () => <CampaignDetail campaign={hollowCrown} editable={false} />,
    'Ops-05-Operation': () => <OperationDetail operation={ironWake} />,
    'Mobile-120-Tablet-Campaigns': () => <CampaignDetail campaign={kestrel} editable lead={<NextMission />} />,
    'Mobile-17-Phone-Campaigns': () => <PhoneCampaign campaign={kestrel} />,
    'Mobile-18-Phone-Operation': () => <PhoneOperation operation={ironWake} />,
    'Mobile-86-Phone-Mission': () => <PhoneMission mission={{ ...ironWake3, warno: ironWake3Warno.slice(0, 8) }} when="Sat 12 Dec, 19:00 · in 2 days" where="Main · Chernarus" updated="Updated 9 Dec" />,
    'Mobile-130-Phone-Intel': () => <PhoneIntelPage intel={anvilIntel} />,
    'Mobile-88-Phone-Missions': () => <PhoneMissionFiles files={activeFiles} counts={[12, 4]} />,
    'Ops-04-New-campaign': () => <CampaignForm />,
    'Ops-21-Edit-campaign': () => <CampaignForm campaign={kestrel} />,
    'Ops-03-Campaign-delete': () => <CampaignForm campaign={kestrel} dialog={<DeleteDialog title="Delete Kestrel Ridge?" summary="This deletes 5 operations, their 12 missions with WARNOs, and 9 intel pages" names={kestrel.operations.map(operation => operation.name)} action="Delete campaign" />} />,
    'Ops-22-New-operation': () => <OperationForm />,
    'Ops-07-Edit-operation': () => <OperationForm operation={ironWake} />,
    'Ops-43-Operation-delete': () => <OperationForm operation={ironWake} dialog={<DeleteDialog title="Delete Iron Wake?" summary="This deletes 5 missions with their WARNOs, and 3 intel pages" names={ironWake.missions.map(mission => mission.name)} action="Delete operation" />} />,
    'Ops-23-New-mission': () => <MissionForm cancelHref="Ops-05-Operation.dc.html" />,
    'Ops-24-Edit-mission': () => <MissionForm mission={{ ...ironWake3, warno: ironWake3Draft }} date="Sat 12 Dec 2026" cancelHref="Ops-08-Mission.dc.html" />,
    'Ops-25-WARNO-edit': () => <MissionForm mission={{ ...ironWake5, warno: [] }} date="Sat 26 Dec 2026" cancelHref="Ops-38-WARNO-none.dc.html" />,
    'Ops-10-New-intel': () => <IntelForm mission="Iron Wake 3" />,
    'Ops-49-Edit-intel': () => <IntelForm intel={anvilIntel} mission="Iron Wake 3" />,
    'Mobile-87-Phone-Mission-edit': () => <PhoneMissionForm mission={{ ...ironWake3, warno: ironWake3PhoneDraft }} date="Sat 12 Dec 2026" />,
    'Mobile-121-Tablet-Operation': () => <OperationDetail operation={ironWake} />,
    'Ops-08-Mission': () => <MissionDetail mission={ironWake3} />,
    'Ops-41-Operation-menu': () => <MissionDetail mission={{ ...ironWake3, warno: ironWake3Warno.slice(0, 8) }} open="operation" />,
    'Ops-26-Intel': () => <IntelDetail intel={anvilIntel} />,
    'Ops-44-Mission-delete': () => <MissionDetail mission={ironWake3} dialog={<DeleteDialog title="Delete Iron Wake 3?" summary="This deletes the WARNO and 2 intel pages" action="Delete mission" />} />,
    'Ops-12-Missions': () => <MissionFiles />,
    'Ops-27-Missions-uploading': () => <MissionFiles view={{ uploading: 'kr_iron_wake_4' }} />,
    'Ops-28-Missions-drop': () => <MissionFilesDrop />,
    'Ops-29-Missions-no-match': () => <MissionFilesNoMatch filter="sumava" />,
    'Ops-13-Missions-grouped': () => <MissionFilesGrouped />,
    'Ops-45-Missions-archived': () => <MissionFilesArchived />,
    'Ops-46-Missions-delete': () => <MissionFilesDelete />,
    'W-Ops-12-Missions-fix': () => <MissionFiles />,
    'Ops-47-Missions-scrolled': () => <MissionFilesScrolled />,
    'Ops-37-Mission-played': () => <MissionDetail mission={ironWake2} />,
    'Ops-38-WARNO-none': () => <MissionDetail mission={ironWake5} />,
    'Ops-42-Mission-menu': () => <MissionDetail mission={{ ...ironWake3, warno: ironWake3Warno.slice(0, 8) }} open="mission" />,
    'Ops-48-Intel-delete': () => <IntelDetail intel={anvilIntel} />,
    'Ops-11-AAR': () => <AfterActionReplays src="/fixtures/ocap.html" />,
};

const overlays: Record<string, ReactNode> = {
    'Ops-48-Intel-delete': <ConfirmOverlay title={`Delete the intel page ${anvilIntel.title}?`} detail="This cannot be undone" action="Delete intel page" />,
};

export function OpsMissions({ id }: { id?: string }) {
    const board = opsBoard(id ?? '');
    if (board.family === 'opp') return <OpsPhoneFrame variant={variants[board.id]} height={board.height} tab={board.tab} overlay={overlays[board.id]}>{pages[board.id]()}</OpsPhoneFrame>;
    return <OpsFrame family={board.family} variant={variants[board.id]} width={board.width} height={board.frame ?? board.height} sandHeight={board.height} body={board.body} tab={board.tab} overlay={overlays[board.id]}>{pages[board.id]()}</OpsFrame>;
}

import './ui/ops-missions-scroll.css';
