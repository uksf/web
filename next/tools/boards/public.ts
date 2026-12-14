import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { PublicHome } from '../../src/public-home';
import { SignIn } from '../../src/sign-in';
import { RequestReset } from '../../src/request-reset';
import { ResetPassword } from '../../src/reset-password';
import { ResetRequested } from '../../src/reset-requested';
import { PublicAbout } from '../../src/public-about';
import aboutSand from '../../src/about-sand.json';
import homeSand from '../../src/public-sand.json';
import signInSand from '../../src/sign-in-sand.json';
import phoneSand from '../../src/phone-sand.json';
import phoneAboutSand from '../../src/phone-about-sand.json';
import { paintCanvas } from '../../src/ui/paint';
import { bundleCss } from './home';

const filled = { email: 'tom.mercer@example.com', password: 'xxxxxxxxxxxx', staySignedIn: true };

function markupFor(fixture: string, width: number) {
    if (fixture === 'Public-2-Sign-in' || fixture === 'W-Public-2-Sign-in-fix' || fixture === 'Mobile-13-Phone-Sign-in' || fixture === 'Mobile-117-Tablet-Sign-in') return createElement(SignIn, { width, onSubmit: () => {} });
    if (fixture === 'Public-3-Sign-in-filled') return createElement(SignIn, { width, initial: filled, onSubmit: () => {} });
    if (fixture === 'Public-4-Sign-in-error') return createElement(SignIn, { width, initial: filled, error: 'Password or email did not match', onSubmit: () => {} });
    if (fixture === 'Public-5-Request-reset' || fixture === 'Mobile-69-Phone-Reset-password') return createElement(RequestReset, { width, email: filled.email, onSubmit: () => {} });
    if (fixture === 'Public-6-Reset-requested' || fixture === 'Mobile-70-Phone-Check-email') return createElement(ResetRequested, { width, email: filled.email });
    if (fixture === 'Public-7-Reset-password' || fixture === 'Mobile-71-Phone-New-password') return createElement(ResetPassword, { width, initial: { ...filled, confirm: filled.password }, onSubmit: () => {} });
    if (fixture === 'Public-9-Reset-password-mismatch') return createElement(ResetPassword, { width, initial: { ...filled, confirm: 'xxxxxxxxxx' }, mismatch: 'Passwords are not the same', onSubmit: () => {} });
    if (fixture === 'Public-10-Reset-password-failed') return createElement(ResetPassword, { width, initial: { ...filled, confirm: filled.password }, failed: true, onSubmit: () => {} });
    if (fixture === 'Public-8-About' || fixture === 'Mobile-23-Phone-About') return createElement(PublicAbout, { width });
    return createElement(PublicHome);
}

export function writePublicBoard(file: string, fixture: string, width: number, height: number) {
    const about = fixture === 'Public-8-About' || fixture === 'Mobile-23-Phone-About';
    const home = fixture === 'Public-1-Home';
    const markup = renderToStaticMarkup(markupFor(fixture, width));
    const phone = width < 600 && !about && !home;
    const sand = fixture === 'Mobile-23-Phone-About' ? phoneAboutSand : about ? aboutSand : home ? homeSand : phone ? phoneSand : signInSand;
    const css = `@import url('/src/ui/public-home.css');\n@import url('/src/ui/sign-in.css');\n@import url('/src/ui/sign-in-widths.css');\n@import url('/src/ui/public-about.css');\n${bundleCss()}`;
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="../public.css"><script src="../../originals/screens/support.js"></script></head><body><x-dc><helmet><link rel="stylesheet" href="../public.css"></helmet>${markup}</x-dc><script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${width},"height":${height}}}'>
const sand = ${JSON.stringify(sand)};
${paintCanvas.toString()}
class Component extends DCLogic {
  componentDidMount() { document.querySelectorAll('canvas[data-public-sand],canvas[data-sign-in-sand],canvas[data-about-sand]').forEach(canvas => paintCanvas(canvas, sand[canvas.dataset.publicSand || canvas.dataset.signInSand || canvas.dataset.aboutSand])); }
  renderVals() { return {}; }
}
</script></body></html>`;
    mkdirSync('design/regenerated/screens', { recursive: true });
    writeFileSync('design/regenerated/public.css', css);
    const path = `design/regenerated/screens/${file}`;
    writeFileSync(path, document);
    return path;
}
