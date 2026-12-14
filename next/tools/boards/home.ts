import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Home } from '../../src/home';
import { ProfileApplicant } from '../../src/profile-applicant';
import { ProfileDischarged } from '../../src/profile-discharged';
import { ProfileMine } from '../../src/profile-mine';
import { ProfileNameDialog, profileNameFixture } from '../../src/profile-name-dialog';
import { ProfileConnectionDialog } from '../../src/profile-connection-dialog';
import { ProfilePasskeyDialog } from '../../src/profile-passkey-dialog';
import { ProfileCodeDialog } from '../../src/profile-code-dialog';
import { ProfileSelectDialog } from '../../src/profile-select-dialog';
import { ProfilePasswordDialog } from '../../src/profile-password-dialog';
import { ProfilePhone } from '../../src/profile-phone';
import { paintCanvas } from '../../src/ui/paint';

const cssImports = [
    '/fonts/fonts.css',
    '/src/ui/tokens.css',
    '/src/ui/logo.css',
    '/src/ui/overlays.css',
    '/src/ui/phone-home.css',
    '/src/ui/phone-bits.css',
    '/src/ui/loa-page.css',
    '/src/ui/loa-rules.css',
    '/src/ui/home-frame.css',
    '/src/ui/week.css',
    '/src/ui/home-chrome.css',
    '/src/ui/home-layout.css',
    '/src/ui/action.css',
    '/src/ui/home-panels.css',
    '/src/ui/home-states.css',
    '/src/ui/funding.css',
    '/src/ui/button.css',
    '/src/ui/card.css',
    '/src/ui/chip.css',
    '/src/ui/dialog.css',
    '/src/ui/missions-list.css',
    '/src/ui/empty.css',
    '/src/ui/field.css',
    '/src/ui/gallery.css',
    '/src/ui/list-detail.css',
    '/src/ui/shell.css',
    '/src/ui/states.css',
    '/src/ui/tabs.css',
    '/src/ui/title.css',
    '/src/ui/profile.css',
    '/src/ui/profile-service.css',
    '/src/ui/profile-dialog.css',
    '/src/ui/profile-phone.css',
];

export function bundleCss() {
    const imports = cssImports.map(file => `@import url('${file}');`).join('\n');
    return `${imports}\n*,*::before,*::after{box-sizing:border-box}body{margin:0}.vh .fx{display:flex}#dc-root>.sc-host{display:contents}\n`;
}

export function boardDocument(markup: string, width: number, height: number, sand: string) {
    const paint = paintCanvas.toString();
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>UKSF · Home</title>
<link rel="stylesheet" href="../home.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&amp;family=JetBrains+Mono:wght@400;500;600;700&amp;display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons">
<script src="../../originals/screens/support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&amp;family=JetBrains+Mono:wght@400;500;600;700&amp;display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons">
<link rel="stylesheet" href="../home.css">
<style>body{margin:0;background:#0c0b09}</style>
</helmet>
${markup}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const SAND = ${sand};
${paint}
class Component extends DCLogic {
  componentDidMount() {
    document.querySelectorAll('canvas[data-sand]').forEach((canvas) => {
      paintCanvas(canvas, SAND[canvas.getAttribute('data-sand')]);
    });
  }
  renderVals() { return {}; }
}
</script>
</body>
</html>
`;
}

export function writeHomeBoard(file: string, fixture: string, width: number, height: number) {
    const markup = renderToStaticMarkup(fixture === 'change-password' ? createElement(ProfileMine, { dialog: createElement(ProfilePasswordDialog, { fixture: { current: '1234567890', next: '12345678901234', confirmation: '12345678901234' }, onSubmit: () => undefined }) }) : fixture === 'teamspeak-select' ? createElement(ProfileMine, { dialog: createElement(ProfileSelectDialog, { fixture: { name: 'SqnLdr.Hartley.J', names: ['SqnLdr.Hartley.J'] }, onSubmit: () => undefined }) }) : fixture === 'teamspeak-code' ? createElement(ProfileMine, { dialog: createElement(ProfileCodeDialog, { fixture: '', onSubmit: () => undefined }) }) : fixture === 'passkeys-unsupported' ? createElement(ProfileMine, { passkeysUnsupported: true }) : fixture === 'passkey-remove' ? createElement(ProfileMine, { dialog: createElement(ProfilePasskeyDialog, { name: 'Bitwarden', onRemove: () => undefined }) }) : fixture === 'teamspeak-connected' || fixture === 'teamspeak-failed' ? createElement(ProfileMine, { dialog: createElement(ProfileConnectionDialog, { failed: fixture === 'teamspeak-failed' }) }) : fixture === 'change-name' ? createElement(ProfileMine, { dialog: createElement(ProfileNameDialog, { fixture: profileNameFixture, onSubmit: () => undefined }) }) : fixture === 'mine' ? createElement(width < 600 ? ProfilePhone : ProfileMine) : fixture === 'member' || fixture === 'member-public' ? createElement(ProfileMine, { member: true, publicView: fixture === 'member-public' }) : fixture === 'applicant' ? createElement(ProfileApplicant) : fixture === 'discharged' || fixture === 'discharged-public' ? createElement(ProfileDischarged, { publicView: fixture === 'discharged-public' }) : createElement(Home, { id: fixture }));
    const particles = JSON.parse(readFileSync('src/particles.json', 'utf8'));
    const extra = JSON.parse(readFileSync('src/sand-extra.json', 'utf8'));
    const profile = JSON.parse(readFileSync('src/profile-sand.json', 'utf8'));
    const applicant = JSON.parse(readFileSync('src/profile-applicant-sand.json', 'utf8'));
    const discharged = JSON.parse(readFileSync('src/profile-discharged-sand.json', 'utf8'));
    const mine = JSON.parse(readFileSync('src/profile-mine-sand.json', 'utf8'));
    const member = JSON.parse(readFileSync('src/profile-member-sand.json', 'utf8'));
    const dialog = JSON.parse(readFileSync('src/profile-dialog-sand.json', 'utf8'));
    const phoneProfile = JSON.parse(readFileSync('src/profile-phone-sand.json', 'utf8'));
    const sand = JSON.stringify({ 'phone-profile-page': phoneProfile.page, 'phone-profile-band': phoneProfile.band, ...particles, ...extra, ...profile, 'applicant-page': applicant.page, 'applicant-band': applicant.band, 'discharged-page': discharged.page, 'discharged-band': discharged.band, 'mine-page': mine.page, 'mine-band': mine.band, 'member-page': member.page, 'member-band': member.band, 'dialog-page': dialog.page, 'dialog-band': dialog.band });
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    mkdirSync('design/regenerated', { recursive: true });
    writeFileSync('design/regenerated/home.css', bundleCss());
    const path = join(dir, file);
    writeFileSync(path, boardDocument(markup, width, height, sand));
    return path;
}

