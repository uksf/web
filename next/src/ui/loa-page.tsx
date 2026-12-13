import type { HomeSpec } from '../home-boards';
import { ParticleCanvas } from '../particle-canvas';
import { LoaMarkup } from './loa-markup';
import './loa-page.css';
import './loa-rules.css';

export function LoaPage({ spec }: { spec: HomeSpec }) {
    return <LoaMarkup canvas={<ParticleCanvas board={spec.sand} frame={{ width: spec.sandW, height: spec.sandH }} />} />;
}
