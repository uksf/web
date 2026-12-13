export function Field({ label, value = '', error, type = 'text', hint }: { label: string; value?: string; error?: string; type?: string; hint?: string }) {
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return (
        <label className={`ui-field${error ? ' bad' : ''}`} htmlFor={id}>
            <span>{label}</span>
            <input id={id} type={type} defaultValue={value} aria-invalid={error ? true : undefined} />
            {error ? <small>{error}</small> : null}
            {hint && !error ? <small className="hint">{hint}</small> : null}
        </label>
    );
}
