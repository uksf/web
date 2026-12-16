import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { throwError } from 'rxjs';
import { AddServerModalComponent } from './add-server-modal.component';
import { GameServersService } from '../../services/game-servers.service';

describe('AddServerModalComponent', () => {
    it('shows an HTTP 400 availability error on the name and blocks submit', async () => {
        TestBed.configureTestingModule({
            providers: [
                AddServerModalComponent,
                { provide: GameServersService, useValue: { checkServerExists: vi.fn(() => throwError(() => ({ status: 400, error: { error: 'killall is a reserved server name' } }))), getServer: vi.fn() } },
                { provide: MatDialog, useValue: {} },
                { provide: MatDialogRef, useValue: { close: vi.fn() } },
                { provide: MAT_DIALOG_DATA, useValue: null }
            ]
        });
        const component = TestBed.inject(AddServerModalComponent);
        component.form.controls.name.markAsDirty();
        component.form.controls.name.setValue('killall');

        await vi.waitFor(() => expect(component.form.controls.name.errors).toEqual({ unavailable: true }));

        expect(component.nameFault).toBe('killall is a reserved server name');
        expect(component.form.valid).toBe(false);
    });
});
