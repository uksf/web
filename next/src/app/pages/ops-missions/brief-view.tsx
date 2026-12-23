import { useLayoutEffect, useRef, useState } from 'react';
import { usePhone } from '../../shell/use-phone';
import { RichView, richTextPlain } from './rich-view';

export function BriefView({ value, label }: { value: string; label: string }) {
    const phone = usePhone();
    const [whole, setWhole] = useState(false);
    const section = useRef<HTMLDivElement>(null);
    const preview = useRef<HTMLParagraphElement>(null);
    const short = phone && !whole;
    useLayoutEffect(() => {
        const text = preview.current;
        if (short && text && text.scrollHeight <= text.clientHeight + 1) setWhole(true);
    }, [short, value]);
    return <div ref={section} className="brief-view" tabIndex={-1}>
        {short ? <><p ref={preview} className="brief-preview">{richTextPlain(value)}</p>
            <button type="button" className="lk2" onClick={() => { setWhole(true); section.current?.focus(); }}>Read the whole brief</button></>
            : <RichView value={value} className="prose" label={label} />}
    </div>;
}
