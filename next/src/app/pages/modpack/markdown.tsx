import { Fragment, type ReactNode } from 'react';

type Block = { kind: 'heading'; text: string } | { kind: 'list'; items: string[] } | { kind: 'text'; text: string };

const inlinePattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text: string): ReactNode[] {
    return text
        .split(inlinePattern)
        .filter(Boolean)
        .map((part, index) => {
            if (part.startsWith('**') && part.endsWith('**')) return <b key={index}>{part.slice(2, -2)}</b>;
            if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
            const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
            if (link)
                return (
                    <a key={index} href={link[2]} target="_blank" rel="nofollow noreferrer">
                        {link[1]}
                    </a>
                );
            return <Fragment key={index}>{part}</Fragment>;
        });
}

export function parseBlocks(markdown: string): Block[] {
    const blocks: Block[] = [];
    for (const raw of markdown.replace(/<br\s*\/?>/g, '').split('\n')) {
        const line = raw.trimEnd();
        const heading = line.match(/^#{1,6}\s+(.*)$/);
        const item = line.match(/^\s*[-*]\s+(.*)$/);
        const last = blocks[blocks.length - 1];
        if (heading) blocks.push({ kind: 'heading', text: heading[1] });
        else if (item) {
            if (last?.kind === 'list') last.items.push(item[1]);
            else blocks.push({ kind: 'list', items: [item[1]] });
        } else if (line.trim()) {
            if (last?.kind === 'list' && /^\s+/.test(line)) last.items[last.items.length - 1] += ` ${line.trim()}`;
            else blocks.push({ kind: 'text', text: line.trim() });
        }
    }
    return blocks;
}

export function Markdown({ text, className = 'mrc' }: { text: string; className?: string }) {
    return (
        <div className={className}>
            {parseBlocks(text).map((block, index) =>
                block.kind === 'heading' ? (
                    <h4 key={index}>{inline(block.text)}</h4>
                ) : block.kind === 'list' ? (
                    <ul key={index}>
                        {block.items.map((item, itemIndex) => (
                            <li key={itemIndex}>{inline(item)}</li>
                        ))}
                    </ul>
                ) : (
                    <p key={index}>{inline(block.text)}</p>
                )
            )}
        </div>
    );
}
