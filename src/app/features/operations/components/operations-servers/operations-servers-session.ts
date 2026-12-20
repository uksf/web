import { BehaviorSubject } from 'rxjs';
import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { GameServer, GameServersUpdate, GameServerUpdate, Mission } from '../../models/game-server';
import { ServersHubService } from '../../services/servers-hub.service';

export interface ServerSessionHost {
    disabled: boolean;
    servers: GameServer[];
    instanceCount: number;
    missions: BehaviorSubject<IDropdownElement[]>;
    mapMissionElement: (mission: Mission) => IDropdownElement;
    tickUptimes: () => void;
    updateServerStatusTexts: () => void;
}

export function bindServersHub(host: ServerSessionHost, hub: ServersHubService): () => void {
    const onDisabled = (state: boolean) => {
        host.disabled = state;
    };
    const onServers = (update: GameServersUpdate) => {
        host.servers = update.servers;
        host.instanceCount = update.instanceCount;
        host.missions.next(update.missions.map(host.mapMissionElement));
        host.tickUptimes();
        host.updateServerStatusTexts();
    };
    const onServer = (update: GameServerUpdate) => {
        if (!host.servers) {
            return;
        }
        const index = host.servers.findIndex((server) => server.id === update.server.id);
        if (index >= 0) {
            host.servers[index] = update.server;
        }
        host.instanceCount = update.instanceCount;
        host.tickUptimes();
        host.updateServerStatusTexts();
    };
    const onInstanceCount = (instanceCount: number) => {
        host.instanceCount = instanceCount;
    };
    const onMissions = (missions: Mission[]) => {
        host.missions.next(missions.map(host.mapMissionElement));
    };

    hub.connect();
    hub.on('ReceiveDisabledState', onDisabled);
    hub.on('ReceiveServersUpdate', onServers);
    hub.on('ReceiveServerUpdate', onServer);
    hub.on('ReceiveInstanceCount', onInstanceCount);
    hub.on('ReceiveMissionsUpdate', onMissions);

    return () => {
        hub.off('ReceiveDisabledState', onDisabled);
        hub.off('ReceiveServersUpdate', onServers);
        hub.off('ReceiveServerUpdate', onServer);
        hub.off('ReceiveInstanceCount', onInstanceCount);
        hub.off('ReceiveMissionsUpdate', onMissions);
        hub.disconnect();
    };
}
