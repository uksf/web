import { createElement } from 'react';
import { Recruitment } from '../../src/recruitment';
import { Application } from '../../src/application';
import sand from '../../src/rec-sand.json';
import { writeSectionBoard } from './section';

const css = ['/src/ui/rec.css', '/src/ui/rec-dialog.css', '/src/ui/rec-phone.css'];

function elementFor(fixture: string, width: number) {
    if (fixture === 'Rec-1-Recruitment' || fixture === 'Mobile-72-Phone-Recruitment') return createElement(Recruitment, { width });
    if (fixture === 'Rec-6-Recruitment-SR1' || fixture === 'Mobile-73-Phone-Recruitment-SR1') return createElement(Recruitment, { width, lead: false });
    if (fixture === 'Rec-2-No-active') return createElement(Recruitment, { width, empty: true });
    if (fixture === 'Rec-4-Application-accepted') return createElement(Application, { width, id: 'zach' });
    if (fixture === 'Rec-5-Application-rejected') return createElement(Application, { width, id: 'leo' });
    if (fixture === 'Rec-7-Reject-confirm') return createElement(Application, { width, id: 'tom', confirmReject: true });
    return createElement(Application, { width, id: 'tom' });
}

export function writeRecBoard(file: string, fixture: string, width: number, height: number) {
    return writeSectionBoard('rec', css, sand, file, elementFor(fixture, width), width, height);
}
