
const GAP_CHAR = '\uFEFF';

interface SelectionEndpoint {
    viewLineIndex: number;
    node: Node;
    offset: number;
    charOffset: number;
}

interface SavedSelection {
    anchor: SelectionEndpoint;
    focus: SelectionEndpoint;
}

export class VirtualScrollSelection {
    private savedSelection: SavedSelection | null = null;
    private mutationObserver: MutationObserver | null = null;
    private topGap: HTMLElement | null = null;
    private bottomGap: HTMLElement | null = null;
    private contentWrapper: HTMLElement | null = null;
    private viewportEl: HTMLElement | null = null;
    private isRestoring = false;

    attach(viewportEl: HTMLElement): void {
        this.viewportEl = viewportEl;

        if (typeof viewportEl.querySelector !== 'function') return;
        this.contentWrapper = viewportEl.querySelector('.cdk-virtual-scroll-content-wrapper') as HTMLElement;
        if (!this.contentWrapper) return;

        this.topGap = document.createElement('div');
        this.topGap.className = 'selection-gap selection-gap-top';
        this.topGap.textContent = GAP_CHAR;

        this.bottomGap = document.createElement('div');
        this.bottomGap.className = 'selection-gap selection-gap-bottom';
        this.bottomGap.textContent = GAP_CHAR;

        this.contentWrapper.prepend(this.topGap);
        this.contentWrapper.append(this.bottomGap);

        this.mutationObserver = new MutationObserver(() => this.onDomMutated());
        this.mutationObserver.observe(this.contentWrapper, { childList: true });

        viewportEl.addEventListener('mousedown', this.onMouseDown);

        if (typeof document.addEventListener === 'function') {
            document.addEventListener('selectionchange', this.onSelectionChange);
        }
    }

    detach(): void {
        this.mutationObserver?.disconnect();
        this.mutationObserver = null;
        this.topGap?.remove();
        this.bottomGap?.remove();
        this.topGap = null;
        this.bottomGap = null;
        this.viewportEl?.removeEventListener('mousedown', this.onMouseDown);
        if (typeof document.removeEventListener === 'function') {
            document.removeEventListener('selectionchange', this.onSelectionChange);
        }
        this.viewportEl = null;
        this.contentWrapper = null;
        this.savedSelection = null;
    }

    getSelectionRange(): { anchor: { viewLineIndex: number; charOffset: number }; focus: { viewLineIndex: number; charOffset: number } } | null {
        if (!this.savedSelection) return null;
        return {
            anchor: { viewLineIndex: this.savedSelection.anchor.viewLineIndex, charOffset: this.savedSelection.anchor.charOffset },
            focus: { viewLineIndex: this.savedSelection.focus.viewLineIndex, charOffset: this.savedSelection.focus.charOffset }
        };
    }

    saveBeforeUpdate(): void {
        this.updateSavedSelection();
    }

    private onMouseDown = (): void => {
        this.savedSelection = null;
    };

    private onSelectionChange = (): void => {
        if (this.isRestoring) return;
        this.updateSavedSelection();
    };

    private onDomMutated(): void {
        if (!this.savedSelection) return;
        this.restoreSelection(this.savedSelection);
    }

    private updateSavedSelection(): void {
        if (typeof document.getSelection !== 'function') return;
        const selection = document.getSelection();
        if (!selection || selection.isCollapsed || !selection.anchorNode || !selection.focusNode) {
            return;
        }

        if (!this.viewportEl) return;
        if (!this.viewportEl.contains(selection.anchorNode) && !this.viewportEl.contains(selection.focusNode)) {
            return;
        }

        const anchor = this.resolveEndpoint(selection.anchorNode, selection.anchorOffset);
        const focus = this.resolveEndpoint(selection.focusNode, selection.focusOffset);

        if (!anchor && !focus) return;

        this.savedSelection = {
            anchor: anchor ?? this.savedSelection?.anchor ?? { viewLineIndex: 0, node: selection.anchorNode, offset: 0, charOffset: 0 },
            focus: focus ?? this.savedSelection?.focus ?? { viewLineIndex: 0, node: selection.focusNode, offset: 0, charOffset: 0 }
        };
    }

    private resolveEndpoint(node: Node, offset: number): SelectionEndpoint | null {
        if (this.topGap?.contains(node) || this.bottomGap?.contains(node)) {
            return null;
        }

        const el = node instanceof Element ? node : node.parentElement;
        const logLineEl = el?.closest?.('.log-line[data-view-index]');
        if (!logLineEl) return null;

        const viewLineIndex = parseInt(logLineEl.getAttribute('data-view-index')!, 10);
        const charOffset = this.computeCharOffset(logLineEl, node, offset);
        return { viewLineIndex, node, offset, charOffset };
    }

    private computeCharOffset(logLineEl: Element, targetNode: Node, targetOffset: number): number {
        const contentEl = logLineEl.querySelector('.line-content');
        if (!contentEl) return 0;
        try {
            const range = document.createRange();
            range.selectNodeContents(contentEl);
            range.setEnd(targetNode, targetOffset);
            return range.toString().length;
        } catch {
            return 0;
        }
    }

    private restoreSelection(saved: SavedSelection): void {
        if (typeof document.getSelection !== 'function') return;
        const selection = document.getSelection();
        if (!selection) return;

        const anchorResolved = this.resolveForRestore(saved.anchor);
        const focusResolved = this.resolveForRestore(saved.focus);
        if (!anchorResolved || !focusResolved) return;

        this.isRestoring = true;
        try {
            selection.setBaseAndExtent(
                anchorResolved.node, anchorResolved.offset,
                focusResolved.node, focusResolved.offset
            );
        } catch (error) {
            void error;
        }
        setTimeout(() => { this.isRestoring = false; });
    }

    private resolveForRestore(endpoint: SelectionEndpoint): { node: Node; offset: number } | null {
        if (endpoint.node.isConnected) {
            const el = endpoint.node instanceof Element ? endpoint.node : endpoint.node.parentElement;
            const logLineEl = el?.closest?.('.log-line[data-view-index]');
            if (logLineEl && parseInt(logLineEl.getAttribute('data-view-index')!, 10) === endpoint.viewLineIndex) {
                return { node: endpoint.node, offset: endpoint.offset };
            }
        }

        if (!this.contentWrapper) return null;

        const logLineEl = this.contentWrapper.querySelector(
            `.log-line[data-view-index="${endpoint.viewLineIndex}"]`
        );
        if (logLineEl) {
            const restored = this.findPositionAtCharOffset(logLineEl, endpoint.charOffset);
            if (restored) return restored;

            const textNode = this.findFirstTextNode(logLineEl);
            if (textNode) {
                return { node: textNode, offset: 0 };
            }
        }

        const renderedIndices = this.getRenderedIndexRange();
        const gapEl = (renderedIndices && endpoint.viewLineIndex < renderedIndices.first)
            ? this.topGap
            : this.bottomGap;

        if (gapEl?.firstChild) {
            const offset = gapEl === this.topGap ? 1 : 0;
            return { node: gapEl.firstChild, offset };
        }

        return null;
    }

    private findPositionAtCharOffset(logLineEl: Element, charOffset: number): { node: Node; offset: number } | null {
        const contentEl = logLineEl.querySelector('.line-content');
        if (!contentEl) return null;

        const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT);
        let remaining = charOffset;
        let node: Node | null;
        while ((node = walker.nextNode())) {
            const len = node.textContent?.length ?? 0;
            if (remaining <= len) {
                return { node, offset: remaining };
            }
            remaining -= len;
        }

        const lastNode = this.findLastTextNode(contentEl);
        if (lastNode) {
            return { node: lastNode, offset: lastNode.textContent?.length ?? 0 };
        }
        return null;
    }

    private findLastTextNode(el: Element): Text | null {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let last: Text | null = null;
        let node: Node | null;
        while ((node = walker.nextNode())) {
            last = node as Text;
        }
        return last;
    }

    private getRenderedIndexRange(): { first: number; last: number } | null {
        if (!this.contentWrapper) return null;
        const all = this.contentWrapper.querySelectorAll('.log-line[data-view-index]');
        if (!all.length) return null;
        return {
            first: parseInt(all[0].getAttribute('data-view-index')!, 10),
            last: parseInt(all[all.length - 1].getAttribute('data-view-index')!, 10)
        };
    }

    private findFirstTextNode(el: Element): Text | null {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        return walker.nextNode() as Text | null;
    }
}
