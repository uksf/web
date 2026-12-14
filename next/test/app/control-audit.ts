import type { Page } from '@playwright/test';

export const controlClasses = ['btn', 'chip', 'tab', 'ab', 'bt', 'gd', 'gb', 'ib', 'qb', 'ic', 'av', 'nca', 'nc', 'lk', 'chk'];
export const containerClasses = ['acts', 'cta', 'ra', 'row-actions', 'qft'];

export type ControlProblem = { tag: string; className: string; text: string; reason: string };

export function auditControls(page: Page): Promise<ControlProblem[]> {
    return page.evaluate(([controls, containers]) => {
        const interactiveRoles = ['button', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'tab', 'checkbox', 'switch', 'option', 'radio', 'combobox', 'slider', 'textbox'];
        const native = 'button, a[href], input, textarea, select, summary, label';
        const reactHandler = (element: Element) => {
            const key = Object.keys(element).find(name => name.startsWith('__reactProps$'));
            const props = key ? (element as unknown as Record<string, Record<string, unknown>>)[key] : undefined;
            return !!props && ['onClick', 'onMouseDown', 'onPointerDown', 'onKeyDown'].some(name => typeof props[name] === 'function');
        };
        const interactive = (element: Element): boolean => {
            if (element.closest(native)) return true;
            const role = element.closest('[role]');
            return !!role && interactiveRoles.includes(role.getAttribute('role') ?? '') && reactHandler(role);
        };
        const visible = (element: Element) => {
            const box = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && !element.closest('[inert], [aria-hidden="true"]');
        };
        const describe = (element: Element, reason: string) => ({ tag: element.tagName.toLowerCase(), className: String(element.getAttribute('class') ?? ''), text: (element.textContent ?? '').trim().slice(0, 60), reason });
        const problems: ReturnType<typeof describe>[] = [];
        const seen = new Set<Element>();
        const check = (element: Element, reason: string) => {
            if (seen.has(element) || !visible(element) || interactive(element)) return;
            seen.add(element);
            problems.push(describe(element, reason));
        };
        for (const name of controls) document.querySelectorAll(`.${name}`).forEach(element => check(element, `styled as .${name}`));
        for (const name of containers) document.querySelectorAll(`.${name} > *`).forEach(element => check(element, `child of .${name}`));
        document.querySelectorAll('[role="menu"] > *:not(hr):not(.qwho)').forEach(element => check(element, 'menu item'));
        document.querySelectorAll('body *').forEach(element => {
            if (getComputedStyle(element).cursor !== 'pointer') return;
            if (element.parentElement && getComputedStyle(element.parentElement).cursor === 'pointer') return;
            check(element, 'pointer cursor');
        });
        document.querySelectorAll('a[href]').forEach(element => {
            if (/\.html?(?:[?#].*)?$/i.test(element.getAttribute('href') ?? '')) problems.push(describe(element, `href ${element.getAttribute('href')}`));
        });
        document.querySelectorAll('canvas, .fx, .gr, .scrim, .ov').forEach(element => {
            if (getComputedStyle(element).pointerEvents !== 'none') problems.push(describe(element, 'overlay catches pointer events'));
        });
        return problems;
    }, [controlClasses, containerClasses] as const);
}

export function horizontalOverflow(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
