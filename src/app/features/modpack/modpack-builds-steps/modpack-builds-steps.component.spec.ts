import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { ModpackBuildsStepsComponent } from './modpack-builds-steps.component';
import { HubConnectionFactory } from '@app/core/services/hub-connection-factory';
import { PermissionsService } from '@app/core/services/permissions.service';
import { ModpackBuildProcessService } from '../modpackBuildProcess.service';
import { ModpackBuild } from '../models/modpack-build';
import { ModpackBuildStep } from '../models/modpack-build-step';
import { ModpackBuildResult } from '../models/modpack-build-result';

function makeStep(index: number, running: boolean, finished: boolean): ModpackBuildStep {
    return { index, name: `Step ${index}`, running, finished, buildResult: finished ? ModpackBuildResult.SUCCESS : ModpackBuildResult.NONE, logs: [] } as unknown as ModpackBuildStep;
}

function makeBuild(id: string, buildNumber: number, running: boolean): ModpackBuild {
    return {
        id,
        buildNumber,
        running,
        finished: !running,
        buildResult: running ? ModpackBuildResult.NONE : ModpackBuildResult.SUCCESS,
        steps: [makeStep(0, false, true), makeStep(1, running, !running), makeStep(2, false, !running)]
    } as unknown as ModpackBuild;
}

describe('ModpackBuildsStepsComponent', () => {
    let component: ModpackBuildsStepsComponent;
    let buildData: Record<string, Subject<ModpackBuild>>;
    let hubs: { endpoint: string; handlers: Record<string, (arg: unknown) => void>; disconnect: ReturnType<typeof vi.fn> }[];
    let mockRouter: { navigate: ReturnType<typeof vi.fn> };

    beforeEach(() => {
        buildData = {};
        hubs = [];
        mockRouter = { navigate: vi.fn() };

        TestBed.configureTestingModule({
            providers: [
                ModpackBuildsStepsComponent,
                {
                    provide: HubConnectionFactory,
                    useValue: {
                        connect: (endpoint: string) => {
                            const hub = {
                                endpoint,
                                handlers: {} as Record<string, (arg: unknown) => void>,
                                disconnect: vi.fn(),
                                reconnected$: new Subject<void>(),
                                on(event: string, callback: (arg: unknown) => void) {
                                    hub.handlers[event] = callback;
                                }
                            };
                            hubs.push(hub);
                            return hub;
                        }
                    }
                },
                {
                    provide: ModpackBuildProcessService,
                    useValue: {
                        getBuildData: (id: string) => {
                            buildData[id] = new Subject<ModpackBuild>();
                            return buildData[id];
                        }
                    }
                },
                { provide: PermissionsService, useValue: { hasPermission: () => false } },
                { provide: ActivatedRoute, useValue: { snapshot: { queryParams: {} } } },
                { provide: Router, useValue: mockRouter }
            ]
        });
        component = TestBed.inject(ModpackBuildsStepsComponent);
        component.scrollView = { scrollTo: vi.fn(), scrollToIndex: vi.fn() } as never;
    });

    function switchBuild(to: ModpackBuild) {
        const previous = component.summary;
        component.summary = to as never;
        component.ngOnChanges({ summary: new SimpleChange(previous, to, false) });
    }

    it('does not open a hub for a build the user switched away from before its data loaded', () => {
        const running = makeBuild('a', 10, true);
        const finished = makeBuild('b', 9, false);
        component.summary = running as never;
        component.ngOnInit();

        switchBuild(finished);
        buildData['a'].next(makeBuild('a', 10, true));
        buildData['b'].next(makeBuild('b', 9, false));

        expect(hubs.filter((hub) => !hub.disconnect.mock.calls.length).map((hub) => hub.endpoint)).toEqual([]);
        expect(component.build.id).toBe('b');
    });

    it('ignores a step from the old build hub after switching builds', () => {
        const running = makeBuild('a', 10, true);
        const finished = makeBuild('b', 9, false);
        component.summary = running as never;
        component.ngOnInit();
        buildData['a'].next(makeBuild('a', 10, true));
        const oldHub = hubs[0];

        switchBuild(finished);
        buildData['b'].next(makeBuild('b', 9, false));
        oldHub.handlers['ReceiveBuildStep'](makeStep(2, true, false));

        expect(finished.steps[2].running).toBe(false);
        expect(component.build.steps[2].running).toBe(false);
    });

    it('stops reacting to build steps after the component is destroyed', () => {
        component.summary = makeBuild('a', 10, true) as never;
        component.ngOnInit();
        buildData['a'].next(makeBuild('a', 10, true));
        const hub = hubs[0];
        component.ngOnDestroy();
        mockRouter.navigate.mockClear();

        hub.handlers['ReceiveBuildStep'](makeStep(1, false, true));
        hub.handlers['ReceiveBuildStep'](makeStep(2, true, false));

        expect(hub.disconnect).toHaveBeenCalled();
        expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('loads the full build for a summary and shows nothing until it arrives', () => {
        component.summary = { id: 'a', buildNumber: 10, running: true, finished: false, hasSteps: true, hasWarning: false } as never;
        component.ngOnInit();

        expect(component.build).toBeUndefined();

        buildData['a'].next(makeBuild('a', 10, true));

        expect(component.build.steps).toHaveLength(3);
        expect(hubs.map((hub) => hub.endpoint)).toEqual(['modpack?buildId=a']);
    });

    it('keeps the loaded steps when the list sends a new summary of the same build', () => {
        const summary = { id: 'a', buildNumber: 10, running: true, finished: false, buildResult: ModpackBuildResult.NONE, hasSteps: true, hasWarning: false };
        component.summary = summary as never;
        component.ngOnInit();
        buildData['a'].next(makeBuild('a', 10, true));
        hubs[0].handlers['ReceiveBuildStep']({ ...makeStep(1, false, true), logs: [{ text: 'done' }] });

        const finished = { ...summary, running: false, finished: true, buildResult: ModpackBuildResult.SUCCESS, endTime: new Date(2026, 11, 3) };
        component.summary = finished as never;
        component.ngOnChanges({ summary: new SimpleChange(summary, finished, false) });

        expect(component.build.finished).toBe(true);
        expect(component.build.buildResult).toBe(ModpackBuildResult.SUCCESS);
        expect(component.build.endTime).toEqual(new Date(2026, 11, 3));
        expect(component.build.steps).toHaveLength(3);
        expect(component.build.steps[1].logs).toEqual([{ text: 'done' }]);
    });

    function loadStep(logs: { text: string; colour: string }[], revision: number) {
        component.summary = makeBuild('a', 10, true) as never;
        component.ngOnInit();
        const build = makeBuild('a', 10, true);
        build.steps[1] = { ...build.steps[1], revision, logs };
        buildData['a'].next(build);
        return build.steps[1];
    }

    it('keeps 2/10 when an older same-length inline update arrives', () => {
        const current = loadStep([{ text: 'inline 2/10', colour: 'inherit' }], 6);
        hubs[0].handlers['ReceiveBuildStep']({ ...current, revision: 4, logs: [{ text: 'inline 1/10', colour: 'inherit' }] });
        expect(component.build.steps[1].logs).toEqual([{ text: 'inline 2/10', colour: 'inherit' }]);
    });

    it('keeps an appended line when a shorter update has a different inline tail', () => {
        const current = loadStep([{ text: 'inline 2/10', colour: 'inherit' }, { text: 'appended after inline', colour: 'inherit' }], 6);
        hubs[0].handlers['ReceiveBuildStep']({ ...current, revision: 3, logs: [{ text: 'inline 1/10', colour: 'inherit' }] });
        expect(component.build.steps[1].logs.map((item) => item.text)).toEqual(['inline 2/10', 'appended after inline']);
    });

    it('replaces the old tail when a newer same-length inline update arrives', () => {
        const current = loadStep([{ text: 'inline 2/10', colour: 'inherit' }], 6);
        hubs[0].handlers['ReceiveBuildStep']({ ...current, revision: 7, logs: [{ text: 'inline 3/10', colour: 'inherit' }] });
        expect(component.build.steps[1].logs).toEqual([{ text: 'inline 3/10', colour: 'inherit' }]);
    });

    it('recovers a final step delivered before the initial snapshot is applied', () => {
        const older = makeBuild('a', 10, true);
        older.steps[1] = { ...older.steps[1], revision: 6, logs: [{ text: 'inline 2/10', colour: 'inherit' }] };
        const finalStep = { ...older.steps[1], revision: 7, running: false, finished: true, logs: [{ text: 'inline 3/10', colour: 'inherit' }, { text: 'appended line', colour: 'inherit' }] };
        component.summary = older as never;
        component.ngOnInit();
        const hub = hubs[0];
        if (hub?.handlers['ReceiveBuildStep']) hub.handlers['ReceiveBuildStep'](finalStep);
        buildData['a'].next(older);
        expect(component.build.steps[1].revision).toBe(7);
        expect(component.build.steps[1].logs.map((item) => item.text)).toEqual(['inline 3/10', 'appended line']);
    });

    it('keeps revision 7 when the reconnect snapshot is an older step', () => {
        const current = loadStep([{ text: 'inline 2/10', colour: 'inherit' }, { text: 'appended line', colour: 'inherit' }], 6);
        const hub = hubs[0] as (typeof hubs)[number] & { reconnected$: Subject<void> };
        hub.reconnected$.next();
        hub.handlers['ReceiveBuildStep']({
            ...current,
            revision: 7,
            logs: [{ text: 'inline 3/10', colour: 'inherit' }, { text: 'appended line', colour: 'inherit' }]
        });
        const older = makeBuild('a', 10, true);
        older.steps[1] = { ...current, revision: 6 };
        buildData['a'].next(older);
        expect(component.build.steps[1].revision).toBe(7);
        expect(component.build.steps[1].logs.map((item) => item.text)).toEqual(['inline 3/10', 'appended line']);
    });
});
