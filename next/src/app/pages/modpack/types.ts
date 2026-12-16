export const BuildResult = { None: 0, Success: 1, Failed: 2, Cancelled: 3, Warning: 4, Skipped: 5 } as const;
export type BuildResult = typeof BuildResult[keyof typeof BuildResult];

export const GameEnvironment = { Release: 0, Rc: 1, Dev: 2 } as const;
export type GameEnvironment = typeof GameEnvironment[keyof typeof GameEnvironment];

export type GithubCommit = { after: string; baseBranch: string; before: string; branch: string; message: string };

export type BuildSummary = {
    id: string;
    version: string;
    buildNumber: number;
    commit: GithubCommit | null;
    running: boolean;
    finished: boolean;
    startTime: string;
    endTime: string;
    buildResult: BuildResult;
    builderId: string;
    isRebuild: boolean;
    environment: GameEnvironment;
    hasSteps?: boolean;
    hasWarning?: boolean;
};

export type LogItem = { text: string; colour: string };

export type BuildStep = {
    index: number;
    startTime: string;
    endTime: string;
    name: string;
    logs: LogItem[];
    running: boolean;
    finished: boolean;
    buildResult: BuildResult;
    revision?: number;
};

export type Build = BuildSummary & { steps: BuildStep[] };

export type Release = { id: string; timestamp: string; version: string; description: string; changelog: string; isDraft: boolean; creatorId: string };

export type GameDataFile = 'config' | 'cba-settings' | 'cba-settings-reference';

export type GameDataExport = { id: string; modpackVersion: string; gameVersion: string; status: string; hasConfig: boolean; hasCbaSettings: boolean; hasCbaSettingsReference: boolean; completedAt: string };

export type NewBuild = { reference: string; ace: boolean; acre: boolean; air: boolean; configuration: string };
