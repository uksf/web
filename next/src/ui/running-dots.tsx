import './running-dots.css';

export function RunningDots({ label }: { label: string }) {
    return <span className="running-dots" role="status" aria-label={label}><i /><i /><i /></span>;
}
