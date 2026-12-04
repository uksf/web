export interface DiskSample {
    mount: string;
    totalMiB: number | null;
    freeMiB: number | null;
    readKiBs: number | null;
    writeKiBs: number | null;
    temp: number | null;
}

export interface NetSample {
    name: string;
    rxKiBs: number | null;
    txKiBs: number | null;
}

export interface HostSample {
    cpus: number;
    cpu: number | null;
    cores: (number | null)[];
    coreMhz?: (number | null)[];
    memTotalMiB: number;
    memAvailableMiB: number;
    swapTotalMiB: number;
    swapUsedMiB: number;
    psiCpu: number | null;
    psiMemory: number | null;
    psiIo: number | null;
    tctl: number | null;
    disks: DiskSample[];
    nets: NetSample[];
}

export interface GroupSample {
    name: string;
    kind: 'service' | 'vm' | 'other';
    cpu: number | null;
    memMiB: number | null;
    readKiBs: number | null;
    writeKiBs: number | null;
    tasks: number | null;
    vcpuAllocated: number | null;
    memAllocatedMiB: number | null;
    stopped: boolean;
}

export interface ArmaSample {
    series: string;
    label: string;
    run: string;
    managed: boolean;
    role: 'server' | 'hc';
    pid: number;
    started: string;
    cpu: number | null;
    rssMiB: number;
    mainThread: number | null;
    busiestOther: number | null;
    busiestOtherName: string | null;
    players: number | null;
    state: string | null;
}

export interface ProcessSample {
    pid: number;
    name: string;
    cpu: number | null;
    rssMiB: number;
    state: string;
    blocked: string | null;
    group: string;
}

export type AlertLevel = 'amber' | 'red';

export interface ActiveAlert {
    rule: string;
    target: string;
    level: AlertLevel;
    detail: string;
}

export interface ResourceSample {
    at: string;
    interval: number;
    host: HostSample;
    groups: GroupSample[];
    arma: ArmaSample[];
    processes: ProcessSample[];
    collectorMs: number | null;
    alerts: ActiveAlert[];
}

export interface ResourcesLive {
    supported: boolean;
    storing: boolean;
    samples: ResourceSample[];
    latest: ResourceSample | null;
}

export interface ResourceRun {
    id: string;
    kind: 'op' | 'untracked';
    runKey: string;
    label: string;
    start: string;
    end: string | null;
    instances: string[];
}

export interface ResourceEvent {
    id: string;
    rule: string;
    target: string;
    label: string;
    level: AlertLevel;
    start: string;
    end: string | null;
    peak: number | null;
    detail: string;
    lastSeen: string;
}

export interface HistorySeries {
    label: string;
    unit: string;
    avg: (number | null)[];
    min: (number | null)[];
    max: (number | null)[];
}

export interface ResourceHistory {
    times: number[];
    series: Record<string, HistorySeries>;
    downsampled: boolean;
}
