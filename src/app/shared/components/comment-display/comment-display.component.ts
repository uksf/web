import { Component, OnInit, Input, OnDestroy, inject, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { first, takeUntil } from 'rxjs/operators';
import { AccountService } from '@app/core/services/account.service';
import { FormBuilder, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { HubConnectionFactory } from '@app/core/services/hub-connection-factory';
import { HubConnectionHandle } from '@app/core/services/hub-connection-handle';
import { TimeAgoPipe } from '@app/shared/pipes/time.pipe';
import { ObjectId } from '@app/shared/models/object-id';
import { CommentThreadService } from '@app/shared/services/comment-thread.service';
import type { Comment } from '@app/shared/services/comment-thread.service';
import { DestroyableComponent } from '@app/shared/components';
import { TextInputComponent } from '../elements/text-input/text-input.component';
import { ButtonComponent } from '../elements/button-pending/button.component';
import { FlexFillerComponent } from '../elements/flex-filler/flex-filler.component';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIcon } from '@angular/material/icon';
import { TimeAgoPipe as TimeAgoPipe_1 } from '../../pipes/time.pipe';

@Component({
    selector: 'app-comment-display',
    templateUrl: './comment-display.component.html',
    styleUrls: ['./comment-display.component.scss'],
    providers: [TimeAgoPipe],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [FormsModule, ReactiveFormsModule, TextInputComponent, ButtonComponent, FlexFillerComponent, MatIconButton, MatTooltip, MatIcon, TimeAgoPipe_1, DatePipe]
})
export class CommentDisplayComponent extends DestroyableComponent implements OnInit, OnDestroy {
    private commentThreadService = inject(CommentThreadService);
    private formBuilder = inject(FormBuilder);
    private accountService = inject(AccountService);
    private hubFactory = inject(HubConnectionFactory);

    @Input() threadId: string;
    private canPostComment;
    private previousResponse;
    private hubConnection: HubConnectionHandle;
    private onReceiveComment = (comment) => {
        this.comments.unshift(comment);
    };
    private onDeleteComment = (id) => {
        this.comments.splice(
            this.comments.findIndex((x) => x.id === id),
            1
        );
    };
    comments: Comment[] = [];
    commentForm = this.formBuilder.group({
        commentContent: ['', Validators.maxLength(1000)]
    });

    ngOnInit() {
        this.getComments();
        this.getCanPostComment();
        this.hubConnection = this.hubFactory.connect(`commentThread?threadId=${this.threadId}`);
        this.hubConnection.on('ReceiveComment', this.onReceiveComment);
        this.hubConnection.on('DeleteComment', this.onDeleteComment);
        this.hubConnection.reconnected$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.getComments();
                this.getCanPostComment();
            }
        });
    }

    override ngOnDestroy() {
        super.ngOnDestroy();
        this.hubConnection.disconnect();
    }

    private getComments() {
        this.commentThreadService
            .getComments(this.threadId)
            .pipe(first())
            .subscribe({
                next: (response) => {
                    if (this.previousResponse !== JSON.stringify(response)) {
                        this.comments = response.comments;
                        this.previousResponse = JSON.stringify(response);
                    }
                }
            });
    }

    getCanPostComment() {
        this.commentThreadService
            .canPost(this.threadId)
            .pipe(first())
            .subscribe({
                next: (canPost: boolean) => {
                    this.canPostComment = canPost;
                }
            });
    }

    hasText() {
        return this.commentForm.controls.commentContent.value != null && this.commentForm.controls.commentContent.value !== '';
    }

    get canPost() {
        return this.canPostComment;
    }

    postComment() {
        if (!this.hasText()) {
            return;
        }

        this.commentThreadService
            .postComment(this.threadId, this.commentForm.controls.commentContent.value)
            .pipe(first())
            .subscribe({
                next: (_) => {
                    this.commentForm.controls.commentContent.setValue('');
                }
            });
    }

    canDelete(comment) {
        return comment.author === this.accountService.account.id;
    }

    deleteComment(comment) {
        this.commentThreadService
            .deleteComment(this.threadId, comment.id)
            .pipe(first())
            .subscribe({
                next: () => {
                    this.commentForm.controls.commentContent.setValue('');
                }
            });
    }

    trackById(index: number, item: { id: string }): string {
        return item.id;
    }

    getAuthorDisplayName(displayName: string) {
        return displayName === ObjectId.EmptyId ? 'Totally Not A Bot' : displayName;
    }
}
