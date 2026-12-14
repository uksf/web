export type Channel = { name: string; id: string; published?: string; content: string };

export const channels: Channel[] = [
    { name: 'Lobby', id: '710495901340139652', published: '10 Nov 2026, 20:00', content: 'https://uk-sf.co.uk/assets/dist/images/discord/lobby-banner.png\n---\n## Welcome to UKSF\n\nUKSF is an Arma 3 milsim unit. We have run since 2011.\n---\n## Join us\n**Apply:** <https://uk-sf.co.uk/application>' },
    { name: 'Joining info', id: '710495901340139900', published: '2 Nov 2026, 18:41', content: '## Joining info\nRead the joining guide before your first operation.' },
    { name: 'Server info', id: '710495901340140212', content: '## Servers\nMain: Saturday operations from 19:30 until late.\nTraining: Wednesday from 19:30.' },
];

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
