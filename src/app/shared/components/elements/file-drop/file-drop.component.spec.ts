import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { NgZone, Renderer2 } from '@angular/core';
import { FileDropComponent } from './file-drop.component';

describe('FileDropComponent', () => {
    let component: FileDropComponent;

    beforeEach(() => {
        vi.useFakeTimers();
        TestBed.configureTestingModule({
            providers: [
                FileDropComponent,
                { provide: NgZone, useValue: { run: (fn: () => void) => fn() } },
                { provide: Renderer2, useValue: { listen: vi.fn().mockReturnValue(() => {}) } }
            ]
        });
        component = TestBed.inject(FileDropComponent);
    });

    afterEach(() => {
        component.ngOnDestroy();
        vi.useRealTimers();
    });

    const createDropEvent = (name: string) => ({
        dataTransfer: {
            dropEffect: '',
            files: [{ name }]
        },
        stopPropagation: vi.fn(),
        preventDefault: vi.fn()
    });

    it('emits dropped files and stops polling timer afterwards', () => {
        const dropped: unknown[] = [];
        component.onFileDrop.subscribe((event) => dropped.push(event));

        component.dropFiles(createDropEvent('mission.pbo'));
        vi.advanceTimersByTime(200);

        expect(dropped).toHaveLength(1);
        expect(component.subscription).toBeUndefined();

        vi.advanceTimersByTime(2000);
        expect(dropped).toHaveLength(1);
    });

    it('unsubscribes previous timer when a second drop occurs before emit', () => {
        component.dropFiles(createDropEvent('first.pbo'));
        const firstSub = component.subscription;

        component.dropFiles(createDropEvent('second.pbo'));

        expect(firstSub.closed).toBe(true);
        vi.advanceTimersByTime(200);
        expect(component.subscription).toBeUndefined();
    });
});
