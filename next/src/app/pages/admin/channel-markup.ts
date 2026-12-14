export type Block = { kind: 'image'; name: string } | { kind: 'heading'; text: string } | { kind: 'text'; parts: Part[] };
export type Part = { kind: 'bold' | 'link' | 'plain'; text: string };

const imageUrl = /^https?:\/\/\S+\.(png|jpe?g|gif|webp)$/i;

function parts(line: string): Part[] {
    return line.split(/(\*\*[^*]+\*\*|<https?:\/\/[^>]+>)/).filter(Boolean).map(piece =>
        piece.startsWith('**') ? { kind: 'bold', text: piece.slice(2, -2) }
            : piece.startsWith('<') ? { kind: 'link', text: piece.slice(1, -1) }
                : { kind: 'plain', text: piece });
}

export function messages(content: string): Block[][] {
    return content.split(/^---$/m).map(message => message.split('\n').map(line => line.trim()).filter(Boolean).map((line): Block =>
        imageUrl.test(line) ? { kind: 'image', name: line.slice(line.lastIndexOf('/') + 1) }
            : line.startsWith('## ') ? { kind: 'heading', text: line.slice(3) }
                : { kind: 'text', parts: parts(line) })).filter(message => message.length);
}
