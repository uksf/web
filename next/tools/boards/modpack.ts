import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Modpack } from '../../src/modpack';
import { ModpackPhoneGuide } from '../../src/modpack-phone-guide';
import { ModpackPhoneReleases } from '../../src/modpack-phone-releases';
import { ModpackPhoneRelease } from '../../src/modpack-phone-release';
import { ModpackPhoneBuilds } from '../../src/modpack-phone-builds';
import { ModpackPhoneBuild } from '../../src/modpack-phone-build';
import { ModpackPhoneRcList } from '../../src/modpack-phone-rc-list';
import { ModpackPhoneWorkshop } from '../../src/modpack-phone-workshop';
import { ModpackPhoneLog } from '../../src/modpack-phone-log';
import phoneSand from '../../src/modpack-phone-sand.json';
import sand from '../../src/modpack-sand.json';
import { boardDocument, bundleCss } from './home';

export function writeModpackBoard(file: string, fixture: string, width: number, height: number) {
    const markup = fixture === 'Mobile-83-Phone-Build-log' ? renderToStaticMarkup(createElement(ModpackPhoneLog, { height })) : fixture === 'Mobile-82-Phone-Workshop' ? renderToStaticMarkup(createElement(ModpackPhoneWorkshop, { height })) : fixture === 'Mobile-81-Phone-RC-build-open' ? renderToStaticMarkup(createElement(ModpackPhoneBuild, { height, rc: true })) : fixture === 'Mobile-80-Phone-RC-builds' ? renderToStaticMarkup(createElement(ModpackPhoneRcList, { height })) : fixture === 'Mobile-79-Phone-Dev-build-open' ? renderToStaticMarkup(createElement(ModpackPhoneBuild, { height })) : fixture === 'Mobile-78-Phone-Dev-builds' ? renderToStaticMarkup(createElement(ModpackPhoneBuilds, { height })) : fixture === 'Mobile-77-Phone-Release-open' ? renderToStaticMarkup(createElement(ModpackPhoneRelease, { height })) : fixture === 'Mobile-76-Phone-Releases' ? renderToStaticMarkup(createElement(ModpackPhoneReleases, { height })) : fixture === 'Mobile-75-Phone-Guide' ? renderToStaticMarkup(createElement(ModpackPhoneGuide, { height })) : renderToStaticMarkup(createElement(Modpack, { tablet: width <= 768, page: fixture === 'Mod-9-Workshop' || fixture === 'Mod-10-Workshop-info' || fixture === 'Mod-11-Install-mod' || fixture === 'Mod-19-Workshop-intervention' || fixture === 'Mod-23-Workshop-needs-attention' ? 'workshop' : fixture === 'Mod-7-RC-build' || fixture === 'Mod-8-RC-build-log' || fixture === 'Mod-22-RC-none' ? 'rc builds' : fixture === 'Mod-1-Guide' || fixture === 'W-Mod-1-Guide-fix' ? 'guide' : fixture === 'Mobile-108-Tablet-Dev-build' || fixture === 'Mod-4-Dev-build' || fixture === 'Mod-5-New-build' || fixture === 'Mod-6-Dev-build-log' || fixture === 'Mod-13-Dev-build-running' || fixture === 'Mod-16-Dev-build-failed' || fixture === 'Mod-17-Dev-build-failed-log' || fixture === 'Mod-18-Dev-build-cancelled' || fixture === 'Mod-20-Dev-builds-none' || fixture === 'Mod-21-Dev-build-none-selected' ? 'dev builds' : 'releases', attention: fixture === 'Mod-23-Workshop-needs-attention', emptyRc: fixture === 'Mod-22-RC-none', noBuildSelected: fixture === 'Mod-21-Dev-build-none-selected', emptyBuilds: fixture === 'Mod-20-Dev-builds-none', intervention: fixture === 'Mod-19-Workshop-intervention', cancelledBuild: fixture === 'Mod-18-Dev-build-cancelled', failedLog: fixture === 'Mod-17-Dev-build-failed-log', failedBuild: fixture === 'Mod-16-Dev-build-failed', previewDraft: fixture === 'Mod-15-Release-draft-preview', editDraft: fixture === 'Mod-14-Release-draft-edit', runningBuild: fixture === 'Mod-13-Dev-build-running', releaseDraft: fixture === 'W-Mod-12-Release-draft-fix' || fixture === 'Mod-12-Release-draft' || fixture === 'Mod-14-Release-draft-edit' || fixture === 'Mod-15-Release-draft-preview', newRelease: fixture === 'Mod-3-New-release', newBuild: fixture === 'Mod-5-New-build', installMod: fixture === 'Mod-11-Install-mod', workshopInfo: fixture === 'Mod-10-Workshop-info', buildLog: fixture === 'Mod-6-Dev-build-log' || fixture === 'Mod-8-RC-build-log' || fixture === 'Mod-17-Dev-build-failed-log' }));
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    writeFileSync('design/regenerated/modpack.css', `@import url('/src/ui/modpack-guide.css');\n@import url('/src/ui/modpack-releases.css');\n@import url('/src/ui/modpack-dialog.css');\n@import url('/src/ui/modpack-build.css');\n@import url('/src/ui/modpack-log.css');\n@import url('/src/ui/modpack-rc.css');\n@import url('/src/ui/modpack-workshop.css');\n${bundleCss().replace('*,*::before', "@import url('/src/ui/modpack-phone.css');\n*,*::before")}`);
    const path = join(dir, file);
    writeFileSync(path, boardDocument(markup, width, height, JSON.stringify({ 'modpack-guide': sand, 'modpack-phone': phoneSand })).replaceAll('../home.css', '../modpack.css'));
    return path;
}
