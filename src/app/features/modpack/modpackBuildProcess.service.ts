import { Injectable, inject } from '@angular/core';
import { DisplayNameService } from '@app/shared/services/display-name.service';
import { HttpClient } from '@angular/common/http';
import { first } from 'rxjs/operators';
import { UrlService } from '@app/core/services/url.service';
import { MatDialog } from '@angular/material/dialog';
import { NewBuild } from './models/new-build';
import { ModpackBuild } from './models/modpack-build';
import { NewModpackBuildModalComponent } from './new-modpack-build-modal/new-modpack-build-modal.component';
import { MessageModalComponent } from '@app/shared/modals/message-modal/message-modal.component';

@Injectable({ providedIn: 'root' })
export class ModpackBuildProcessService {
    private displayNameService = inject(DisplayNameService);
    private httpClient = inject(HttpClient);
    private urls = inject(UrlService);
    private dialog = inject(MatDialog);

    branches: string[] = [];

    getBranches() {
        this.httpClient.get(this.urls.apiUrl + '/github/branches').subscribe({
            next: (branches: string[]) => {
                this.branches = branches;
                this.branches.unshift('No branch');
            }
        });
    }

    duration(startTime: Date, endTime: Date): string {
        const totalSeconds = Math.max(0, Math.floor((new Date(endTime).getTime() - new Date(startTime).getTime()) / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
    }

    branch(branch: string): string {
        return branch.replace('refs/heads/', '');
    }

    getBuilderName(id: string, callback: (arg0: string) => void, callbackError: () => void) {
        this.displayNameService
            .getName(id)
            .then((name: string) => {
                callback(name);
            })
            .catch(() => {
                callbackError();
            });
    }

    getBuildData(id: string) {
        return this.httpClient.get<ModpackBuild>(this.urls.apiUrl + `/modpack/builds/${id}`);
    }

    newBuild(callback: () => void) {
        this.dialog
            .open(NewModpackBuildModalComponent, {
                data: { branches: this.branches }
            })
            .afterClosed()
            .subscribe({
                next: (newBuild: NewBuild) => {
                    if (newBuild) {
                        // get request for new build
                        this.httpClient.post(this.urls.apiUrl + `/modpack/newbuild`, newBuild).subscribe({
                            next: () => {
                                callback();
                            },
                            error: (error) => {
                                this.dialog.open(MessageModalComponent, {
                                    data: { message: error.error }
                                });
                            }
                        });
                    }
                }
            });
    }

    rebuild(build: { id: string }, callback: () => void, errorCallback?: () => void) {
        this.httpClient
            .post(this.urls.apiUrl + `/modpack/builds/${build.id}/rebuild`, null)
            .pipe(first())
            .subscribe({
                next: () => {
                    callback();
                },
                error: (error) => {
                    errorCallback?.();
                    if (error?.error) {
                        this.dialog.open(MessageModalComponent, {
                            data: { message: error.error }
                        });
                    }
                }
            });
    }

    cancel(build: { id: string }, errorCallback: () => void) {
        this.httpClient
            .post(this.urls.apiUrl + `/modpack/builds/${build.id}/cancel`, null)
            .pipe(first())
            .subscribe({
                next: () => {},
                error: () => {
                    errorCallback();
                }
            });
    }
}
