import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Apply, type ApplyStep } from '../../src/apply';
import sand from '../../src/apply-sand.json';
import discordSand from '../../src/apply-discord-sand.json';
import steamSand from '../../src/apply-steam-sand.json';
import loadingSand from '../../src/apply-loading-sand.json';
import acceptedSand from '../../src/apply-accepted-sand.json';
import phoneSand from '../../src/apply-phone-sand.json';
import identitySand from '../../src/apply-identity-sand.json';
import passkeySand from '../../src/apply-passkey-sand.json';
import emailSand from '../../src/apply-email-sand.json';
import teamspeakSand from '../../src/apply-teamspeak-sand.json';
import detailsSand from '../../src/apply-details-sand.json';
import submittedSand from '../../src/apply-submitted-sand.json';
import submittedWideSand from '../../src/apply-submitted-wide-sand.json';
import rejectedSand from '../../src/apply-rejected-sand.json';
import { boardDocument, bundleCss } from './home';

const steps: Record<string, ApplyStep> = { 'Apply-2-Identity': 'identity', 'Apply-10-Identity-passkey': 'passkey', 'Apply-3-Email': 'email', 'Apply-4-TeamSpeak': 'teamspeak', 'Apply-6-Details': 'details', 'Apply-7-Submitted': 'submitted', 'W-Apply-7-Submitted-fix': 'submitted', 'Apply-9-Rejected': 'rejected' };
const sands: Record<string, { w: number; h: number; c: string; p: string }> = { 'Apply-2-Identity': identitySand, 'Apply-10-Identity-passkey': passkeySand, 'Apply-3-Email': emailSand, 'Apply-4-TeamSpeak': teamspeakSand, 'Apply-6-Details': detailsSand, 'Apply-7-Submitted': submittedSand, 'W-Apply-7-Submitted-fix': submittedWideSand, 'Apply-9-Rejected': rejectedSand };

export function writeApplyBoard(file: string, _fixture: string, width: number, height: number) {
    const platform = _fixture === 'Apply-5-Discord' ? 'Discord' : _fixture === 'Apply-11-Steam' ? 'Steam' : _fixture === 'Apply-12-Communications-loading' ? 'loading' : _fixture === 'Apply-8-Accepted' ? 'accepted' : undefined;
    const step = steps[_fixture];
    const markup = renderToStaticMarkup(createElement(Apply, { platform, tablet: _fixture === 'Mobile-118-Tablet-Apply', phone: _fixture === 'Mobile-14-Phone-Apply', step, narrow: _fixture === 'W-Apply-7-Submitted-fix' }));
    const dir = 'design/regenerated/screens';
    mkdirSync(dir, { recursive: true });
    writeFileSync('design/regenerated/apply.css', bundleCss().replace('*,*::before', "@import url('/src/ui/apply.css');\n*,*::before"));
    const path = join(dir, file);
    const painted = sands[_fixture] ?? (platform === 'Discord' ? discordSand : platform === 'Steam' ? steamSand : platform === 'loading' ? loadingSand : platform === 'accepted' ? acceptedSand : _fixture === 'Mobile-14-Phone-Apply' ? phoneSand : sand);
    writeFileSync(path, boardDocument(markup, width, height, JSON.stringify({ apply: painted })).replaceAll('../home.css', '../apply.css'));
    return path;
}
