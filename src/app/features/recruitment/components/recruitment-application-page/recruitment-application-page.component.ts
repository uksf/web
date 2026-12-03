import { Component, HostListener, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe, NgClass, NgStyle, AsyncPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RecruitmentService } from '../../services/recruitment.service';
import { CommentDisplayComponent } from '@app/shared/components/comment-display/comment-display.component';
import { AccountService } from '@app/core/services/account.service';
import { MatDialog } from '@angular/material/dialog';
import { MembershipState } from '@app/shared/models/account';
import { AsyncSubject, BehaviorSubject } from 'rxjs';
import { first } from 'rxjs/operators';
import { ApplicationState, DetailedApplication, Recruiter } from '@app/features/application/models/application';
import { IDropdownElement } from '@app/shared/components/elements/dropdown-base/dropdown-base.component';
import { OnlineState } from '@app/shared/models/online-state';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';
import { CountryPickerService, ICountry } from '@app/shared/services/country-picker/country-picker.service';
import { PermissionsService } from '@app/core/services/permissions.service';
import { ConfirmationModalComponent } from '@app/shared/modals/confirmation-modal/confirmation-modal.component';
import { Permissions } from '@app/core/services/permissions';
import { MatIconButton, MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTooltip } from '@angular/material/tooltip';
import { NgxPermissionsModule } from 'ngx-permissions';
import { DropdownComponent } from '../../../../shared/components/elements/dropdown/dropdown.component';
import { FormsModule } from '@angular/forms';
import { MatCard } from '@angular/material/card';
import { CommentDisplayComponent as CommentDisplayComponent_1 } from '../../../../shared/components/comment-display/comment-display.component';
import { CountryImage, CountryName } from '../../../../shared/pipes/country.pipe';
import { DefaultContentAreasComponent } from '@app/shared/components/content-areas/default-content-areas/default-content-areas.component';
import { FullContentAreaComponent } from '@app/shared/components/content-areas/full-content-area/full-content-area.component';

@Component({
    selector: 'app-recruitment-application-page',
    templateUrl: './recruitment-application-page.component.html',
    styleUrls: ['./recruitment-application-page.component.scss'],
    providers: [DatePipe],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        DefaultContentAreasComponent,
        FullContentAreaComponent,
        MatIconButton,
        MatIcon,
        NgClass,
        MatProgressSpinner,
        MatButton,
        MatTooltip,
        RouterLink,
        NgxPermissionsModule,
        DropdownComponent,
        FormsModule,
        MatCard,
        NgStyle,
        CommentDisplayComponent_1,
        AsyncPipe,
        DatePipe,
        CountryImage,
        CountryName
    ]
})
export class RecruitmentApplicationPageComponent {
    private recruitmentService = inject(RecruitmentService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private permissions = inject(PermissionsService);
    private accountService = inject(AccountService);
    private dialog = inject(MatDialog);

    @ViewChild('recruiterCommentsDisplay') recruiterCommentDisplay: CommentDisplayComponent;
    @ViewChild('applicationCommentsDisplay') applicationCommentDisplay: CommentDisplayComponent;
    membershipState = MembershipState;
    applicationState = ApplicationState;
    countries: ICountry[];
    accountId: string;
    application: DetailedApplication;
    otherRolePreferenceOptions: string[];
    recruiters: Recruiter[];
    recruiterElements$ = new BehaviorSubject<IDropdownElement[]>([]);
    selected: IDropdownElement | null = null;
    updating: boolean;
    teamspeakState: AsyncSubject<OnlineState> = new AsyncSubject<OnlineState>();
    discordState: AsyncSubject<OnlineState> = new AsyncSubject<OnlineState>();
    adminOverride: boolean = false;
    rolePreferenceOptions: string[] = ['NCO', 'Officer', 'Aviation', 'Medic'];

    constructor() {
        this.countries = CountryPickerService.countries;

        if (this.route.snapshot.params.id) {
            this.accountId = this.route.snapshot.params.id;
        } else {
            this.accountId = this.accountService.account.id;
        }

        this.getApplication();
    }

    @HostListener('window:keydown', ['$event'])
    @HostListener('window:keyup', ['$event'])
    onKey(event: KeyboardEvent) {
        this.adminOverride = event.shiftKey && this.permissions.hasPermission(Permissions.SUPERADMIN);
    }

    getApplication() {
        this.recruitmentService
            .getApplication(this.accountId)
            .pipe(first())
            .subscribe({
                next: (response: DetailedApplication) => {
                    const application = response;
                    if (application.account.id === this.accountService.account.id && application.account.application.state === ApplicationState.WAITING) {
                        this.router.navigate(['/application']).then();
                        return;
                    }

                    if (
                        application.account.id === this.accountService.account.id ||
                        this.permissions.hasAnyPermissionOf([Permissions.RECRUITER, Permissions.RECRUITER_LEAD, Permissions.COMMAND, Permissions.ADMIN])
                    ) {
                        this.application = application;
                        this.otherRolePreferenceOptions = this.rolePreferenceOptions.filter((x: string) => !application.account.rolePreferences.includes(x));

                        this.getTeamspeakState();
                        this.getDiscordState();

                        if (this.permissions.hasPermission(Permissions.RECRUITER_LEAD)) {
                            this.recruitmentService
                                .getRecruiters()
                                .pipe(first())
                                .subscribe({
                                    next: (recruiters) => {
                                        this.recruiters = recruiters.filter((x: Recruiter) => x.active);
                                        const elements = this.recruiters.map((r) => ({ value: r.id, displayValue: r.name }));
                                        this.recruiterElements$.next(elements);
                                        const match = elements.find((e) => e.value === this.application.recruiterId);
                                        this.selected = match ?? { value: this.application.recruiterId, displayValue: this.application.recruiter };
                                    }
                                });
                        }
                        this.updating = false;
                    } else {
                        this.router.navigate(['/home']).then();
                    }
                }
            });
    }

    getTeamspeakState() {
        this.recruitmentService
            .getTeamspeakOnlineState(this.accountId)
            .pipe(first())
            .subscribe({
                next: (state) => {
                    this.teamspeakState.next(state);
                    this.teamspeakState.complete();
                }
            });
    }

    getDiscordState() {
        this.recruitmentService
            .getDiscordOnlineState(this.accountId)
            .pipe(first())
            .subscribe({
                next: (state) => {
                    this.discordState.next(state);
                    this.discordState.complete();
                }
            });
    }

    setNewRecruiter(element: IDropdownElement) {
        this.updating = true;
        this.recruitmentService
            .setRecruiter(this.accountId, element.value)
            .pipe(first())
            .subscribe({
                next: () => {
                    this.getApplication();
                    this.recruiterCommentDisplay.getCanPostComment();
                    this.applicationCommentDisplay.getCanPostComment();
                },
                error: (error) => {
                    this.updating = false;
                    this.dialog.open(MessageModalComponent, {
                        data: { message: error }
                    });
                }
            });
    }

    updateApplicationState(updatedState: ApplicationState) {
        this.updating = true;
        this.recruitmentService
            .updateApplicationState(this.accountId, updatedState)
            .pipe(first())
            .subscribe({
                next: () => {
                    this.getApplication();
                },
                error: (error) => {
                    this.updating = false;
                    this.dialog.open(MessageModalComponent, {
                        data: { message: error }
                    });
                }
            });
    }

    resetApplicationToCandidate() {
        this.dialog
            .open(ConfirmationModalComponent, {
                data: { message: `Are you sure you want to reset ${this.application.displayName} to a Candidate?\nThis will remove any rank, unit, and role assignments.` }
            })
            .afterClosed()
            .pipe(first())
            .subscribe({
                next: (result) => {
                    if (result) {
                        this.updateApplicationState(ApplicationState.WAITING);
                    }
                }
            });
    }

    isAcceptableAge() {
        return this.adminOverride || this.isApplicationAcceptableAge() || this.isApplicationJustAcceptableAge();
    }

    getAgeColour() {
        return this.isApplicationAcceptableAge() ? 'green' : this.isApplicationJustAcceptableAge() ? 'goldenrod' : 'red';
    }

    getDiscordName(discordState) {
        return discordState.online
            ? discordState.nickname !== this.application.displayName
                ? 'Online as ' + discordState.nickname
                : 'Online'
            : discordState.nickname === ''
            ? 'Offline (Not in server)'
            : 'Offline';
    }

    back() {
        this.router.navigate(['/recruitment']);
    }

    private isApplicationAcceptableAge() {
        return this.application.age.years >= this.application.acceptableAge;
    }

    private isApplicationJustAcceptableAge() {
        return this.application.age.years === this.application.acceptableAge - 1 && this.application.age.months === 11;
    }
}
