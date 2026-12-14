import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CommandOrg } from '../../src/command-org';
import { CommandOrgPhone } from '../../src/command-org-phone';
import phoneParticles from '../../src/command-org-phone-particles.json';
import { deleteCaptain, deleteCorporal, deleteTraining, deleteUnit } from '../../src/command-org-confirm-fixture';
import particles from '../../src/command-org-particles.json';
import { boardDocument, bundleCss } from './home';

export function writeCommandOrgBoard(file: string, fixture: string, width: number, height: number) {
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    const css = bundleCss().replace('*,*::before', "@import url('/src/command-org.css');\n@import url('/src/command-org-members.css');\n@import url('/src/command-org-training.css');\n@import url('/src/command-org-confirm.css');\n@import url('/src/command-org-units.css');\n@import url('/src/command-org-unit-drag.css');\n@import url('/src/command-org-unit-editor.css');\n@import url('/src/ui/command-org-select.css');\n@import url('/src/command-org-ranks.css');\n@import url('/src/command-org-training-list.css');\n@import url('/src/command-org-phone.css');\n*,*::before");
    writeFileSync('design/regenerated/command-org.css', css);
    const initialMember = fixture === 'Cmd-05-Member-expanded' ? 'LCpl.Fairbairn.G' : undefined;
    const initialMode = fixture === 'Cmd-06-Members-view-mode' ? 'My CoC' : 'All';
    const initialGrouped = ['Cmd-07-Members-grouped', 'Cmd-27-Member-not-attached'].includes(fixture);
    const initialTraining = fixture === 'Cmd-08-Edit-training';
    const confirmation = fixture === 'Cmd-19-Delete-rank' ? deleteCorporal : fixture === 'Cmd-20-Delete-unused-rank' ? deleteCaptain : fixture === 'Cmd-22-Delete-training' ? deleteTraining : fixture === 'Cmd-30-Delete-unit' ? deleteUnit : undefined;
    const markup = /^Mobile-(5[2-9]|6[0-8])-/.test(fixture) ? renderToStaticMarkup(createElement(CommandOrgPhone, { page: /Mobile-5[789]-Phone-/.test(fixture) ? 'units' : /Mobile-6[012]-Phone-/.test(fixture) ? 'ranks' : /Mobile-6[345]-Phone-/.test(fixture) ? 'roles' : /Mobile-6[678]-Phone-/.test(fixture) ? 'training' : 'members', trainingEditor: fixture === 'Mobile-67-Phone-Training-open' ? 'edit' : fixture === 'Mobile-68-Phone-Add-training' ? 'add' : undefined, roleEditor: fixture === 'Mobile-64-Phone-Role-open' ? 'edit' : fixture === 'Mobile-65-Phone-Add-role' ? 'add' : undefined, rankEditor: fixture === 'Mobile-61-Phone-Rank-open' ? 'edit' : fixture === 'Mobile-62-Phone-Add-rank' ? 'add' : undefined, unitEditor: fixture === 'Mobile-58-Phone-Unit-open' ? 'edit' : fixture === 'Mobile-59-Phone-Add-unit' ? 'add' : undefined, grouped: fixture !== 'Mobile-52-Phone-Members', member: ['Mobile-54-Phone-Member-open', 'Mobile-56-Phone-Member-no-troop'].includes(fixture) ? 'Sgt.Holloway.P' : fixture === 'Mobile-55-Phone-Member-outside-SFM' ? 'LCpl.Fairbairn.G' : undefined, unattached: fixture === 'Mobile-56-Phone-Member-no-troop' })) : renderToStaticMarkup(createElement(CommandOrg, { tablet: fixture === 'Mobile-109-Tablet-Members', initialDuplicate: fixture === 'Cmd-32-Add-unit-name-taken', auxiliary: fixture === 'Cmd-31-Units-auxiliary', initialDrag: fixture === 'Cmd-29-Move-unit', initialTeamspeak: fixture === 'Cmd-28-Edit-unit-changed' ? '140' : undefined, unattached: fixture === 'Cmd-27-Member-not-attached', confirmation, addingRole: fixture === 'Cmd-21-Add-role', initialMember, initialMode, initialGrouped, initialTraining, addingRank: fixture === 'Cmd-13-Add-rank', rankMode: fixture === 'Cmd-17-Insert-rank' ? 'insert' : fixture === 'Cmd-18-Edit-rank' ? 'edit' : undefined, addingTraining: fixture === 'Cmd-16-Add-training', page: ['Cmd-15-Training', 'Cmd-16-Add-training', 'Cmd-22-Delete-training'].includes(fixture) ? 'training' : ['Cmd-14-Roles', 'Cmd-21-Add-role'].includes(fixture) ? 'roles' : ['Cmd-12-Ranks', 'Cmd-13-Add-rank', 'Cmd-17-Insert-rank', 'Cmd-18-Edit-rank', 'Cmd-19-Delete-rank', 'Cmd-20-Delete-unused-rank'].includes(fixture) ? 'ranks' : ['Cmd-09-Units', 'Cmd-10-Edit-unit', 'Cmd-11-Add-unit', 'Cmd-28-Edit-unit-changed', 'Cmd-29-Move-unit', 'Cmd-30-Delete-unit', 'Cmd-31-Units-auxiliary', 'Cmd-32-Add-unit-name-taken'].includes(fixture) ? 'units' : 'members', initialUnit: ['Cmd-10-Edit-unit', 'Cmd-28-Edit-unit-changed', 'Cmd-30-Delete-unit'].includes(fixture) ? 'Air Troop' : ['Cmd-11-Add-unit', 'Cmd-32-Add-unit-name-taken'].includes(fixture) ? '__new__' : undefined }));
    const html = boardDocument(markup, width, height, JSON.stringify({ ...particles, 'phone-page': phoneParticles.page })).replaceAll('../home.css', '../command-org.css').replace(fixture.startsWith('Mobile-5') ? 'body{margin:0;background:#0c0b09}' : 'body{margin:0;background:#111}', 'body{margin:0;background:#111}');
    const path = join(dir, file);
    writeFileSync(path, html);
    return path;
}
