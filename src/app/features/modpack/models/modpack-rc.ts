import { ModpackBuildSummary } from './modpack-build-summary';

export interface ModpackRc {
    version: string;
    builds: ModpackBuildSummary[];
}
