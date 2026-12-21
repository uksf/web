import type { Root } from 'react-dom/client';
import { Sand, type SandName } from './sand';
import { siteApproved } from './site-sand-spec';

const frame = { position: 'relative', overflow: 'hidden', background: '#100e0b', boxShadow: '0 0 0 1px rgba(255,240,210,.12)' } as const;
const fill = '.lab-sand { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: left top; }';

function Patch({ name, width, height }: { name: SandName; width: number; height: number }) {
    return <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <figcaption>{name}</figcaption>
        <div data-px-host="" data-lab={name} style={{ ...frame, width, height }}><Sand name={name} className="lab-sand" /></div>
    </figure>;
}

function SandLab() {
    return <main style={{ minHeight: '100vh', padding: 16, display: 'flex', flexDirection: 'column', gap: 16, background: '#0c0b09', color: '#e6dfd0', font: '13px "JetBrains Mono", monospace' }}>
        <style>{fill}</style>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <Patch name="home" width={880} height={764} />
            <Patch name="page" width={480} height={764} />
        </div>
        <pre style={{ margin: 0 }}>{JSON.stringify(siteApproved, null, 2)}</pre>
    </main>;
}

export function startSandLab(root: Root) {
    root.render(<SandLab />);
}
