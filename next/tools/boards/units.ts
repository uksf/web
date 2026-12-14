import { createElement } from 'react';
import { UnitPage, Units } from '../../src/units';
import sand from '../../src/units-sand.json';
import { writeSectionBoard } from './section';

const css = ['/src/ui/units.css', '/src/ui/units-phone.css'];

function elementFor(fixture: string, width: number) {
    if (fixture === 'Units-2-Secondary') return createElement(Units, { width, view: 'secondary' });
    if (fixture === 'Units-3-Auxiliary') return createElement(Units, { width, view: 'auxiliary' });
    if (fixture === 'Units-4-Unit' || fixture === 'Mobile-31-Phone-Unit') return createElement(UnitPage, { width, id: 'air-troop' });
    return createElement(Units, { width });
}

export function writeUnitsBoard(file: string, fixture: string, width: number, height: number) {
    return writeSectionBoard('units', css, sand, file, elementFor(fixture, width), width, height);
}
