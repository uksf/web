import { Fragment, type ReactNode } from 'react';

type Block = { kind: 'heading'; text: string } | { kind: 'list'; items: string[] } | { kind: 'text'; text: string };

const inlinePattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

function safeHref(href: string) {
    return /^https?:\/\//i.test(href) ? href : null;
}

function inline(text: string): ReactNode[] {
    return text.split(inlinePattern).filter(Boolean).map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) return <b key={index}>{part.slice(2, -2)}</b>;
        if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
        const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        const href = link ? safeHref(link[2]) : null;
        if (link && href) return <a key={index} href={href} target="_blank" rel="nofollow noreferrer">{link[1]}</a>;
        return <Fragment key={index}>{part}</Fragment>;
    });
}

export function parseCardMarkdown(markdown: string): Block[] {
    const blocks: Block[] = [];
    for (const raw of markdown.split('\n')) {
        const line = raw.trimEnd();
        const heading = line.match(/^#{1,6}\s+(.*)$/);
        const item = line.match(/^\s*[-*]\s+(.*)$/);
        const last = blocks[blocks.length - 1];
        if (heading) blocks.push({ kind: 'heading', text: heading[1] });
        else if (item) {
            if (last?.kind === 'list') last.items.push(item[1]);
            else blocks.push({ kind: 'list', items: [item[1]] });
        } else if (line.trim()) blocks.push({ kind: 'text', text: line.trim() });
    }
    return blocks;
}

export function CardMarkdown({ text }: { text: string }) {
    return <div className="dsc-md">{parseCardMarkdown(text).map((block, index) => block.kind === 'heading'
        ? <h4 key={index}>{inline(block.text)}</h4>
        : block.kind === 'list' ? <ul key={index}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{inline(item)}</li>)}</ul>
            : <p key={index}>{inline(block.text)}</p>)}</div>;
}
