async function siteWasUpdated() {
    const entry = document.querySelector('script[type="module"][src]')?.getAttribute('src');
    const page = await fetch('/', { cache: 'no-store' });
    return Boolean(entry) && page.ok && !(await page.text()).includes(String(entry));
}

export async function loadEditor(openHost: () => HTMLElement | null) {
    try {
        const [{ default: Quill }, table] = await Promise.all([import('quill'), import('quill-table-up')]);
        return { Quill, ...table, TableUp: table.default };
    } catch (error) {
        console.error('The text editor did not load', error);
        const updated = await siteWasUpdated().catch(() => false);
        const host = openHost();
        if (host && updated) window.location.reload();
        else if (host) host.textContent = 'The text did not load. Refresh the page to try again.';
        return null;
    }
}
