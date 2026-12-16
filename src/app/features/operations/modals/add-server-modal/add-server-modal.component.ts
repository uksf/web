import { Component, OnDestroy, inject, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormBuilder, FormControl, ValidationErrors, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { getValidationError } from '@app/shared/services/form-helper.service';
import { Observable, of, Subject, timer } from 'rxjs';
import { catchError, first, map, switchMap, takeUntil } from 'rxjs/operators';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef, MatDialogTitle, MatDialogContent, MatDialogActions } from '@angular/material/dialog';
import { GameServersService } from '../../services/game-servers.service';
import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { AutofocusStopComponent } from '../../../../shared/components/elements/autofocus-stop/autofocus-stop.component';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { TextInputComponent } from '../../../../shared/components/elements/text-input/text-input.component';
import { DropdownComponent } from '../../../../shared/components/elements/dropdown/dropdown.component';
import { MatButton } from '@angular/material/button';

@Component({
    selector: 'app-add-server-modal',
    templateUrl: './add-server-modal.component.html',
    styleUrls: ['./add-server-modal.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [AutofocusStopComponent, MatDialogTitle, CdkScrollable, MatDialogContent, FormsModule, ReactiveFormsModule, TextInputComponent, DropdownComponent, MatDialogActions, MatButton]
})
export class AddServerModalComponent implements OnDestroy {
    private formBuilder = inject(FormBuilder);
    private dialog = inject(MatDialog);
    private dialogRef = inject<MatDialogRef<AddServerModalComponent>>(MatDialogRef);
    private gameServersService = inject(GameServersService);
    data = inject<AddServerModalData>(MAT_DIALOG_DATA);

    private destroy$ = new Subject<void>();
    environmentElements: IDropdownElement[] = [
        { value: '0', displayValue: 'Release' },
        { value: '1', displayValue: 'Rc' },
        { value: '2', displayValue: 'Dev' }
    ];
    serverOptionElements: IDropdownElement[] = [
        { value: '0', displayValue: 'None' },
        { value: '1', displayValue: 'Run alone' },
        { value: '2', displayValue: 'DCG' }
    ];
    environmentElements$ = of(this.environmentElements);
    serverOptionElements$ = of(this.serverOptionElements);
    form = this.formBuilder.group({
        name: ['', Validators.required, this.validateServer.bind(this)],
        port: ['', Validators.required],
        apiPort: ['', Validators.required, this.validateServer.bind(this)],
        numberHeadlessClients: [0, Validators.required],
        profileName: ['', Validators.required],
        hostName: ['', Validators.required],
        password: ['', Validators.required],
        adminPassword: ['', Validators.required],
        environment: new FormControl<IDropdownElement | null>(null, Validators.required),
        serverOption: new FormControl<IDropdownElement | null>(null, Validators.required)
    });
    getValidationError = getValidationError;
    validationMessages = {
        name: [
            { type: 'required', message: 'Name is required' },
            { type: 'serverTaken', message: 'That name is already in use' },
            { type: 'unavailable', message: () => this.nameFault }
        ],
        apiPort: [
            { type: 'required', message: 'Api Port is required' },
            { type: 'serverTaken', message: 'That api port is already in use' },
            { type: 'unavailable', message: () => this.portFault }
        ],
        port: [{ type: 'required', message: 'Port is required' }],
        numberHeadlessClients: [{ type: 'required', message: 'Headless client count is required' }],
        profileName: [{ type: 'required', message: 'Profile name is required' }],
        hostName: [{ type: 'required', message: 'Server display name is required' }],
        password: [{ type: 'required', message: 'Server password is required' }],
        adminPassword: [{ type: 'required', message: 'Admin password is required' }],
        environment: [{ type: 'required', message: 'Environment is required' }],
        serverOption: [{ type: 'required', message: 'Server option is required' }]
    };
    edit = false;
    nameFault = 'That name is not available';
    portFault = 'Could not check availability. Try again.';
    changes = new Set<string>();
    server;
    submitting = false;

    constructor() {
        const data = this.data;

        if (data) {
            this.edit = true;
            this.server = data.server;
            this.form.patchValue({
                name: this.server.name,
                port: this.server.port,
                apiPort: this.server.apiPort,
                numberHeadlessClients: this.server.numberHeadlessClients,
                profileName: this.server.profileName,
                hostName: this.server.hostName,
                password: '',
                adminPassword: ''
            });
            this.form.controls.environment.setValue(this.environmentElements.find((e) => e.value === String(this.server.environment)));
            this.form.controls.serverOption.setValue(this.serverOptionElements.find((e) => e.value === String(this.server.serverOption)));
            this.gameServersService
                .getServer(this.server.id)
                .pipe(first(), takeUntil(this.destroy$))
                .subscribe({
                    next: (loaded) => this.applyCredentials(loaded.password ?? '', loaded.adminPassword ?? ''),
                    error: () => undefined
                });
            Object.keys(this.form.controls).forEach((key) => {
                this.form
                    .get(key)
                    .valueChanges.pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (change) => {
                            const compareValue = key === 'environment' || key === 'serverOption' ? Number((change as IDropdownElement)?.value) : change;
                            if (compareValue !== this.server[key]) {
                                this.changes.add(key);
                            } else {
                                this.changes.delete(key);
                            }
                        }
                    });
            });
        } else {
            this.form.controls.environment.setValue(this.environmentElements[0]);
            this.form.controls.serverOption.setValue(this.serverOptionElements[0]);
            this.changes.add('dummy');
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    submit() {
        this.submitting = true;
        if (this.edit) {
            this.server.name = this.form.controls.name.value;
            this.server.port = this.form.controls.port.value;
            this.server.apiPort = this.form.controls.apiPort.value;
            this.server.numberHeadlessClients = this.form.controls.numberHeadlessClients.value;
            this.server.profileName = this.form.controls.profileName.value;
            this.server.hostName = this.form.controls.hostName.value;
            this.server.password = this.form.controls.password.value;
            this.server.adminPassword = this.form.controls.adminPassword.value;
            this.server.environment = Number(this.form.controls.environment.value?.value);
            this.server.serverOption = Number(this.form.controls.serverOption.value?.value);
            this.gameServersService
                .editServer(this.server)
                .pipe(first())
                .subscribe({
                    next: (environmentChanged: boolean) => {
                        this.dialogRef.close(environmentChanged);
                    },
                    error: () => {
                        this.submitting = false;
                    }
                });
        } else {
            const payload = this.getFormRawValues();
            this.gameServersService
                .addServer(JSON.stringify(payload))
                .pipe(first())
                .subscribe({
                    next: () => {
                        this.dialogRef.close(false);
                    },
                    error: () => {
                        this.submitting = false;
                    }
                });
        }
    }

    private applyCredentials(password: string, adminPassword: string) {
        this.server.password = password;
        this.server.adminPassword = adminPassword;
        const patch: { password?: string; adminPassword?: string } = {};
        if (!this.form.controls.password.dirty) patch.password = password;
        if (!this.form.controls.adminPassword.dirty) patch.adminPassword = adminPassword;
        if (Object.keys(patch).length) this.form.patchValue(patch);
        this.syncCredential('password');
        this.syncCredential('adminPassword');
    }

    private syncCredential(key: 'password' | 'adminPassword') {
        if (this.form.controls[key].value !== this.server[key]) this.changes.add(key);
        else this.changes.delete(key);
    }

    private validateServer(control: AbstractControl): Observable<ValidationErrors | null> {
        return timer(200).pipe(
            switchMap(() => {
                const checked = control.value;
                if (control.pristine || checked === null || checked === '') return of(null);
                const body = this.edit ? this.server : {};
                return this.gameServersService.checkServerExists(checked, body).pipe(
                    map((response) => (control.value !== checked ? control.errors : response ? { serverTaken: true } : null)),
                    catchError((error) => {
                        if (control.value !== checked) return of(control.errors);
                        const message = error?.statusCode === 400 ? error.error || 'That name is not available' : error?.error || 'Could not check availability. Try again.';
                        if (control === this.form.controls.apiPort) this.portFault = message;
                        else this.nameFault = message;
                        return of({ unavailable: true });
                    })
                );
            })
        );
    }

    private getFormRawValues() {
        const raw = this.form.getRawValue();
        return {
            ...raw,
            environment: Number(this.form.controls.environment.value?.value ?? 0),
            serverOption: Number(this.form.controls.serverOption.value?.value ?? 0)
        };
    }
}

interface AddServerModalData {
    server?: Record<string, unknown>;
}
