export function returnFocus(previous: Element | null) {
    if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body) { previous.focus(); return; }
    const main = document.getElementById('main');
    if (main) main.tabIndex = -1;
    (document.querySelector<HTMLElement>('.app-command-layer .o6f') ?? main)?.focus({ preventScroll: true });
}
