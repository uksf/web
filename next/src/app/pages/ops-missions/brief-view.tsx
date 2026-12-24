import { useLayoutEffect, useRef, useState } from 'react';
import { usePhone } from '../../shell/use-phone';
import { RichView, richTextPlain } from './rich-view';

export function BriefView({ value, label }: { value: string; label: string }) {
    const phone = usePhone();
    const [openedValue, setOpenedValue] = useState<string | null>(null);
    const [fits, setFits] = useState(false);
    const section = useRef<HTMLDivElement>(null);
    const preview = useRef<HTMLParagraphElement>(null);
    const shortens = phone && openedValue !== value;
    useLayoutEffect(() => {
        const text = preview.current;
        if (!shortens || !text) return;
        const measure = () => setFits(text.scrollHeight <= text.clientHeight + 1);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(text);
        return () => observer.disconnect();
    }, [shortens, value]);
    const open = () => { setOpenedValue(value); section.current?.focus(); };
    return <div ref={section} className="brief-view" tabIndex={-1}>
        {shortens ? <p ref={preview} className={fits ? 'brief-preview brief-measure' : 'brief-preview'} aria-hidden={fits || undefined}>{richTextPlain(value)}</p> : null}
        {shortens && !fits ? <button type="button" className="lk2" onClick={open}>Read the whole brief</button> : <RichView value={value} className="prose" label={label} />}
    </div>;
}
