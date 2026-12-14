import { Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Home } from '../home';
import { DialogsPage } from '../dialogs';
import { DialogHarness } from '../dialog-harness';
import { PublicHome } from '../public-home';
import { SignIn } from '../sign-in';
import { RequestReset } from '../request-reset';
import { ResetPassword } from '../reset-password';
import { ResetRequested } from '../reset-requested';
import { PublicAbout } from '../public-about';
import { Apply } from '../apply';
import { ProfileApplicant } from '../profile-applicant';
import { ProfileDischarged } from '../profile-discharged';
import { ProfileMine } from '../profile-mine';
import { ProfileNameDialog, profileNameFixture } from '../profile-name-dialog';
import { ProfileConnectionDialog } from '../profile-connection-dialog';
import { ProfilePasskeyDialog } from '../profile-passkey-dialog';
import { ProfileCodeDialog } from '../profile-code-dialog';
import { ProfileSelectDialog } from '../profile-select-dialog';
import { ProfilePasswordDialog } from '../profile-password-dialog';
import { Info } from '../info';
import { CommandRequests } from '../command-requests';
import { CommandOrg } from '../command-org';
import { CommandOrgPhone } from '../command-org-phone';
import { CommandOrgPhoneTrainingRequest } from '../command-org-phone-training-request';
import { deleteCaptain, deleteCorporal, deleteTraining, deleteUnit } from '../command-org-confirm-fixture';
import { Modpack } from '../modpack';
import { ModpackPhoneGuide } from '../modpack-phone-guide';
import { ModpackPhoneReleases } from '../modpack-phone-releases';
import { ModpackPhoneRelease } from '../modpack-phone-release';
import { ModpackPhoneBuilds } from '../modpack-phone-builds';
import { ModpackPhoneBuild } from '../modpack-phone-build';
import { ModpackPhoneRcList } from '../modpack-phone-rc-list';
import { ModpackPhoneWorkshop } from '../modpack-phone-workshop';
import { ModpackPhoneLog } from '../modpack-phone-log';
import { OpsServers } from '../ops-servers';
import { OpsMissions } from '../ops-missions';
import '../ui/modpack-guide.css';
import '../ui/modpack-releases.css';
import '../ui/modpack-dialog.css';
import '../ui/modpack-build.css';
import '../ui/modpack-log.css';
import '../ui/modpack-rc.css';
import '../ui/modpack-workshop.css';
import { Gallery } from '../ui/gallery';
import { Recruitment } from '../recruitment';
import { Application } from '../application';
import { UnitPage, Units } from '../units';
import '../style.css';
import '../command-org.css';
import '../command-org-members.css';
import '../command-org-training.css';
import '../command-org-units.css';
import '../command-org-unit-drag.css';
import '../command-org-unit-editor.css';
import '../ui/button.css';
import '../ui/card.css';
import '../ui/chip.css';
import '../ui/dialog.css';
import '../ui/empty.css';
import '../ui/field.css';
import '../ui/select.css';
import '../ui/gallery.css';
import '../ui/list-detail.css';
import '../ui/shell.css';
import '../ui/states.css';
import '../ui/tabs.css';
import '../ui/title.css';
import '../ui/apply.css';
import '../ui/profile.css';
import '../ui/profile-service.css';
import '../ui/profile-dialog.css';
import '../ui/profile-phone.css';
import '../info.css';
import '../command-requests.css';
import '../command-requests-dialog.css';
import '../command-requests-history.css';
import '../command-requests-phone.css';
import '../command-requests-sheet.css';
import { Personnel } from '../personnel';
import { viewRoutes, type PersonnelView } from '../personnel-boards';
import { AdminRoute } from '../admin/admin';

function ApplicationRoute() {
    const { id } = useParams();
    return <Application id={id ?? ''} />;
}

function UnitRoute() {
    const { id } = useParams();
    return <UnitPage id={id ?? ''} />;
}

function HomeRoute() {
    const { id } = useParams();
    return <Home id={id} />;
}

function ProfileNameRoute() {
    const navigate = useNavigate();
    return <ProfileMine dialog={<ProfileNameDialog fixture={profileNameFixture} onSubmit={() => navigate('/profile/mine')} />} />;
}

function ProfilePasskeyRoute() {
    const navigate = useNavigate();
    return <ProfileMine dialog={<ProfilePasskeyDialog name="Bitwarden" onRemove={() => navigate('/profile/mine')} />} />;
}

function DialogRoute() {
    const { id } = useParams();
    return <DialogsPage id={id ?? ''} />;
}

function CommandRequestsRoute() {
    const { id } = useParams();
    return <CommandRequests id={id} />;
}

function OpsMissionsRoute() {
    const { id } = useParams();
    return <OpsMissions id={id} />;
}

function OpsServersRoute() {
    const { id } = useParams();
    return <OpsServers id={id} />;
}

function CommandOrgRoute() {
    const [params] = useSearchParams();
    return <CommandOrg initialMember={params.get('member') ?? undefined} initialMode={params.get('mode') === 'coc' ? 'My CoC' : 'All'} initialGrouped={params.get('grouped') === '1'} unattached={params.get('unattached') === '1'} initialTraining={params.get('training') === '1'} />;
}

void document.fonts.load('16px Archivo');
void document.fonts.load('16px "JetBrains Mono"');
void document.fonts.load('24px "Material Icons"');

export function BoardRoutes() {
    return (
        <Routes>
            <Route path="" element={<Home />} />
            <Route path="home" element={<Home />} />
            <Route path="home/:id" element={<HomeRoute />} />
            <Route path="dialogs/harness" element={<DialogHarness />} />
            <Route path="dialogs/:id" element={<DialogRoute />} />
            <Route path="public/home" element={<PublicHome />} />
            <Route path="public/sign-in" element={<SignIn onSubmit={() => {}} />} />
            <Route path="public/sign-in/filled" element={<SignIn initial={{ email: 'tom.mercer@example.com', password: 'xxxxxxxxxxxx', staySignedIn: true }} onSubmit={() => {}} />} />
            <Route path="public/sign-in/error" element={<SignIn initial={{ email: 'tom.mercer@example.com', password: 'xxxxxxxxxxxx', staySignedIn: true }} error="Password or email did not match" onSubmit={() => {}} />} />
            <Route path="public/reset" element={<RequestReset email="tom.mercer@example.com" onSubmit={() => {}} />} />
            <Route path="public/reset/password" element={<ResetPassword initial={{ email: 'tom.mercer@example.com', password: 'xxxxxxxxxxxx', confirm: 'xxxxxxxxxxxx', staySignedIn: true }} onSubmit={() => {}} />} />
            <Route path="public/reset/mismatch" element={<ResetPassword initial={{ email: 'tom.mercer@example.com', password: 'xxxxxxxxxxxx', confirm: 'xxxxxxxxxx', staySignedIn: true }} mismatch="Passwords are not the same" onSubmit={() => {}} />} />
            <Route path="public/reset/failed" element={<ResetPassword initial={{ email: 'tom.mercer@example.com', password: 'xxxxxxxxxxxx', confirm: 'xxxxxxxxxxxx', staySignedIn: true }} failed onSubmit={() => {}} />} />
            <Route path="public/reset-requested" element={<ResetRequested email="tom.mercer@example.com" />} />
            <Route path="public/about" element={<PublicAbout />} />
            <Route path="apply/information" element={<Apply />} />
            <Route path="apply/accepted" element={<Apply platform="accepted" />} />
            <Route path="apply/discord" element={<Apply platform="Discord" />} />
            <Route path="apply/steam" element={<Apply platform="Steam" />} />
            <Route path="apply/communications/loading" element={<Apply platform="loading" />} />
            <Route path="apply/identity" element={<Apply step="identity" />} />
            <Route path="apply/identity/passkey" element={<Apply step="passkey" />} />
            <Route path="apply/email" element={<Apply step="email" />} />
            <Route path="apply/teamspeak" element={<Apply step="teamspeak" />} />
            <Route path="apply/details" element={<Apply step="details" />} />
            <Route path="apply/submitted" element={<Apply step="submitted" />} />
            <Route path="apply/rejected" element={<Apply step="rejected" />} />
            <Route path="profile/mine" element={<ProfileMine />} />
            <Route path="profile/passkeys-unsupported" element={<ProfileMine passkeysUnsupported />} />
            <Route path="profile/change-password" element={<ProfileMine dialog={<ProfilePasswordDialog fixture={{ current: '1234567890', next: '12345678901234', confirmation: '12345678901234' }} onSubmit={() => undefined} />} />} />
            <Route path="profile/change-name" element={<ProfileNameRoute />} />
            <Route path="profile/passkey-remove" element={<ProfilePasskeyRoute />} />
            <Route path="profile/teamspeak-select" element={<ProfileMine dialog={<ProfileSelectDialog fixture={{ name: 'SqnLdr.Hartley.J', names: ['SqnLdr.Hartley.J'] }} onSubmit={() => undefined} />} />} />
            <Route path="profile/teamspeak-code" element={<ProfileMine dialog={<ProfileCodeDialog fixture="" onSubmit={() => undefined} />} />} />
            <Route path="profile/teamspeak-connected" element={<ProfileMine dialog={<ProfileConnectionDialog />} />} />
            <Route path="profile/teamspeak-failed" element={<ProfileMine dialog={<ProfileConnectionDialog failed />} />} />
            <Route path="profile/member" element={<ProfileMine member />} />
            <Route path="profile/member-public" element={<ProfileMine member publicView />} />
            <Route path="profile/applicant" element={<ProfileApplicant />} />
            <Route path="profile/discharged" element={<ProfileDischarged />} />
            <Route path="profile/discharged-public" element={<ProfileDischarged publicView />} />
            <Route path="information" element={<Info />} />
            <Route path="information/about" element={<Info about />} />
            <Route path="information/docs" element={<Info docs />} />
            <Route path="information/docs/folder" element={<Info docs folder />} />
            <Route path="information/docs/document" element={<Info docs document />} />
            <Route path="information/docs/editing" element={<Info docs document editing />} />
            <Route path="information/docs/new-folder" element={<Info docs newFolder />} />
            <Route path="information/docs/tree-hidden" element={<Info docs document treeHidden />} />
            <Route path="information/docs/new-document" element={<Info docs newDocument />} />
            <Route path="information/boards" element={<Info boards />} />
            <Route path="information/boards/denied" element={<Info deniedBoard />} />
            <Route path="information/boards/empty" element={<Info boards emptyBoards />} />
            <Route path="information/boards/menu" element={<Info boards boardMenu />} />
            <Route path="information/boards/create" element={<Info boards newBoard />} />
            <Route path="information/boards/board" element={<Info kanban />} />
            <Route path="information/boards/board/card" element={<Info kanban card />} />
            <Route path="information/boards/settings" element={<Info kanban boardSettings />} />
            {(Object.entries(viewRoutes) as [PersonnelView, string][]).map(([view, path]) => <Route path={path.slice(1)} element={<Personnel view={view} />} key={view} />)}
            <Route path="recruitment" element={<Recruitment />} />
            <Route path="recruitment/sr1" element={<Recruitment lead={false} />} />
            <Route path="recruitment/empty" element={<Recruitment empty />} />
            <Route path="recruitment/tom/reject" element={<Application id="tom" confirmReject />} />
            <Route path="recruitment/:id" element={<ApplicationRoute />} />
            <Route path="units" element={<Units />} />
            <Route path="units/secondary" element={<Units view="secondary" />} />
            <Route path="units/auxiliary" element={<Units view="auxiliary" />} />
            <Route path="units/unit/:id" element={<UnitRoute />} />
            <Route path="admin/*" element={<AdminRoute />} />
            <Route path="command-requests/:id" element={<CommandRequestsRoute />} />
            <Route path="command/phone/members/member/LCpl.Fairbairn.G" element={<CommandOrgPhone grouped member="LCpl.Fairbairn.G" />} />
            <Route path="command/phone/members/member/Sgt.Holloway.P/unattached" element={<CommandOrgPhone grouped member="Sgt.Holloway.P" unattached />} />
            <Route path="command/phone/members/member/Sgt.Holloway.P" element={<CommandOrgPhone grouped member="Sgt.Holloway.P" />} />
            <Route path="command/phone/training" element={<CommandOrgPhone page="training" />} />
            <Route path="command/phone/training/sniper" element={<CommandOrgPhone page="training" trainingEditor="edit" />} />
            <Route path="command/phone/training/add" element={<CommandOrgPhone page="training" trainingEditor="add" />} />
            <Route path="command/phone/roles" element={<CommandOrgPhone page="roles" />} />
            <Route path="command/phone/roles/combat-medic" element={<CommandOrgPhone page="roles" roleEditor="edit" />} />
            <Route path="command/phone/roles/add" element={<CommandOrgPhone page="roles" roleEditor="add" />} />
            <Route path="command/phone/ranks" element={<CommandOrgPhone page="ranks" />} />
            <Route path="command/phone/ranks/corporal" element={<CommandOrgPhone page="ranks" rankEditor="edit" />} />
            <Route path="command/phone/ranks/add" element={<CommandOrgPhone page="ranks" rankEditor="add" />} />
            <Route path="command/phone/units" element={<CommandOrgPhone page="units" />} />
            <Route path="command/phone/units/air-troop" element={<CommandOrgPhone page="units" unitEditor="edit" />} />
            <Route path="command/phone/units/add" element={<CommandOrgPhone page="units" unitEditor="add" />} />
            <Route path="command/phone/members/grouped" element={<CommandOrgPhone grouped />} />
            <Route path="command/phone/members" element={<CommandOrgPhone />} />
            <Route path="command/phone/training-request" element={<div className="command-org" style={{ position: 'relative', minHeight: '100vh' }}><CommandOrgPhoneTrainingRequest fixture={{ members: ['Sgt.Holloway.P'], training: ['Fast Rope Qualified', 'Night Vision'], action: 'Add' }} onSubmit={() => undefined} onClose={() => undefined} /></div>} />
            <Route path="command/members" element={<CommandOrgRoute />} />
            <Route path="command/units" element={<CommandOrg page="units" />} />
            <Route path="command/units/auxiliary" element={<CommandOrg page="units" auxiliary />} />
            <Route path="command/units/edit" element={<CommandOrg page="units" initialUnit="Air Troop" />} />
            <Route path="command/units/edit-changed" element={<CommandOrg page="units" initialUnit="Air Troop" initialTeamspeak="140" />} />
            <Route path="command/units/delete" element={<CommandOrg page="units" initialUnit="Air Troop" confirmation={deleteUnit} />} />
            <Route path="command/units/move" element={<CommandOrg page="units" initialDrag />} />
            <Route path="command/units/add-duplicate" element={<CommandOrg page="units" initialUnit="__new__" initialDuplicate />} />
            <Route path="command/units/add" element={<CommandOrg page="units" initialUnit="__new__" />} />
            <Route path="command/training" element={<CommandOrg page="training" />} />
            <Route path="command/training/add" element={<CommandOrg page="training" addingTraining />} />
            <Route path="command/training/delete" element={<CommandOrg page="training" confirmation={deleteTraining} />} />
            <Route path="command/roles" element={<CommandOrg page="roles" />} />
            <Route path="command/roles/add" element={<CommandOrg page="roles" addingRole />} />
            <Route path="command/ranks" element={<CommandOrg page="ranks" />} />
            <Route path="command/ranks/add" element={<CommandOrg page="ranks" addingRank />} />
            <Route path="command/ranks/insert" element={<CommandOrg page="ranks" rankMode="insert" />} />
            <Route path="command/ranks/edit" element={<CommandOrg page="ranks" rankMode="edit" />} />
            <Route path="command/ranks/delete" element={<CommandOrg page="ranks" confirmation={deleteCorporal} />} />
            <Route path="command/ranks/delete-unused" element={<CommandOrg page="ranks" confirmation={deleteCaptain} />} />
            <Route path="modpack/guide" element={window.innerWidth <= 640 ? <ModpackPhoneGuide height={window.innerHeight} /> : <Modpack />} />
            <Route path="modpack/releases" element={window.innerWidth <= 640 ? <ModpackPhoneReleases height={window.innerHeight} /> : <Modpack page="releases" />} />
            <Route path="modpack/releases/5.24.2" element={window.innerWidth <= 640 ? <ModpackPhoneRelease height={window.innerHeight} /> : <Modpack page="releases" />} />
            <Route path="modpack/releases/draft" element={<Modpack page="releases" releaseDraft />} />
            <Route path="modpack/releases/draft/edit" element={<Modpack page="releases" releaseDraft editDraft />} />
            <Route path="modpack/releases/draft/preview" element={<Modpack page="releases" releaseDraft previewDraft />} />
            <Route path="modpack/releases/new" element={<Modpack page="releases" newRelease />} />
            <Route path="modpack/workshop" element={window.innerWidth <= 640 ? <ModpackPhoneWorkshop height={window.innerHeight} /> : <Modpack page="workshop" />} />
            <Route path="modpack/workshop/info" element={<Modpack page="workshop" workshopInfo />} />
            <Route path="modpack/workshop/install" element={<Modpack page="workshop" installMod />} />
            <Route path="modpack/rc-builds" element={window.innerWidth <= 640 ? <ModpackPhoneRcList height={window.innerHeight} /> : <Modpack page="rc builds" />} />
            <Route path="modpack/rc-builds/5.24.3/2" element={window.innerWidth <= 640 ? <ModpackPhoneBuild height={window.innerHeight} rc /> : <Modpack page="rc builds" />} />
            <Route path="modpack/rc-builds/5.24.3/2/log" element={<Modpack page="rc builds" buildLog />} />
            <Route path="modpack/dev-builds" element={window.innerWidth <= 640 ? <ModpackPhoneBuilds height={window.innerHeight} /> : <Modpack page="dev builds" />} />
            <Route path="modpack/dev-builds/963" element={window.innerWidth <= 640 ? <ModpackPhoneBuild height={window.innerHeight} /> : <Modpack page="dev builds" />} />
            <Route path="modpack/dev-builds/964" element={<Modpack page="dev builds" runningBuild />} />
            <Route path="modpack/dev-builds/961" element={<Modpack page="dev builds" failedBuild />} />
            <Route path="modpack/dev-builds/959" element={<Modpack page="dev builds" cancelledBuild />} />
            <Route path="modpack/dev-builds/empty" element={<Modpack page="dev builds" emptyBuilds />} />
            <Route path="modpack/dev-builds/select" element={<Modpack page="dev builds" noBuildSelected />} />
            <Route path="modpack/rc-builds/empty" element={<Modpack page="rc builds" emptyRc />} />
            <Route path="modpack/workshop/attention" element={<Modpack page="workshop" attention />} />
            <Route path="modpack/workshop/intervention" element={<Modpack page="workshop" intervention />} />
            <Route path="modpack/dev-builds/961/log" element={<Modpack page="dev builds" buildLog failedLog />} />
            <Route path="modpack/dev-builds/new" element={<Modpack page="dev builds" newBuild />} />
            <Route path="modpack/dev-builds/964/log" element={window.innerWidth <= 640 ? <ModpackPhoneLog height={window.innerHeight} /> : <Modpack page="dev builds" buildLog />} />
            <Route path="modpack/dev-builds/963/log" element={<Modpack page="dev builds" buildLog />} />
            <Route path="ops/servers" element={<OpsServers />} />
            <Route path="ops/servers/:id" element={<OpsServersRoute />} />
            <Route path="ops/npcs" element={<OpsServers tab="NPCs" />} />
            <Route path="ops/npcs/:id" element={<OpsServersRoute />} />
            <Route path="operations/:id" element={<OpsMissionsRoute />} />
            <Route path="_gallery" element={<Gallery />} />
        </Routes>
    );
}

