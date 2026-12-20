import { first } from 'rxjs/operators';
import { GameServersService } from '../../services/game-servers.service';
import { ServerLogHost } from './server-log-host';
import { scrollToBottom } from './server-log-viewport';

export function handleLogKeydown(host: ServerLogHost, event: KeyboardEvent): void {
    const tag = (event.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
        return;
    }
    if (event.key === 'Home') {
        event.preventDefault();
        host.tailEnabled = false;
        host.viewport?.scrollToIndex(0);
    } else if (event.key === 'End') {
        event.preventDefault();
        scrollToBottom(host);
    }
}

export function downloadLogFile(host: ServerLogHost, gameServersService: GameServersService): void {
    host.isDownloading = true;
    gameServersService
        .downloadLog(host.server.id, host.activeSource)
        .pipe(first())
        .subscribe({
            next: (blob) => {
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = `${host.server.name}_${host.activeSource}.rpt`;
                anchor.click();
                URL.revokeObjectURL(url);
                host.isDownloading = false;
            },
            error: () => {
                host.isDownloading = false;
            }
        });
}

export function copyLineLink(host: ServerLogHost, event: MouseEvent, displayedIndex: number): void {
    event.stopPropagation();
    const rawIdx = host.displayedIndices[displayedIndex] ?? displayedIndex;
    const url = `${window.location.origin}/operations/servers?log=${host.server.id}&line=${rawIdx + 1}`;
    navigator.clipboard.writeText(url).catch(() => undefined);
}
