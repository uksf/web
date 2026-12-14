import { infoEditorValue } from './info-editor';
import { mountRichTextEditor } from './ui/rich-text-editor';

const mount = () => {
    const host = document.querySelector<HTMLDivElement>('#dc-root .rich-text-editor');
    const toolbar = document.querySelector<HTMLDivElement>('#dc-root .rich-text-toolbar');
    if (!host || !toolbar) return false;
    void mountRichTextEditor(host, toolbar, infoEditorValue, () => {});
    return true;
};
if (!mount()) {
    const observer = new MutationObserver(() => {
        if (mount()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
}
