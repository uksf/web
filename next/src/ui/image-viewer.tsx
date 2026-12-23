import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import './image-viewer.css';

export type ViewerImage = { src: string; caption: string };

export function ImageViewer({ images, start, onClose }: { images: ViewerImage[]; start: number; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [index, setIndex] = useState(start);
    const image = images[index];
    useEffect(() => { dialog.current?.showModal(); }, []);
    const step = (change: number) => setIndex(current => Math.min(images.length - 1, Math.max(0, current + change)));
    const key = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft') step(-1);
        if (event.key === 'ArrowRight') step(1);
    };
    const dismiss = (target: EventTarget) => { if (!(target instanceof Element) || !target.closest('button, img')) dialog.current?.close(); };
    return <dialog className="image-viewer" ref={dialog} aria-label={image.caption} onClose={onClose} onKeyDown={key} onClick={event => dismiss(event.target)}>
        <div className="image-viewer-top"><b>{image.caption}</b>{images.length > 1 ? <span>{`${index + 1} of ${images.length}`}</span> : null}
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><i className="mi" aria-hidden="true">close</i></button></div>
        <div className="image-viewer-stage">
            {images.length > 1 ? <button type="button" aria-label="Previous image" disabled={index === 0} onClick={() => step(-1)}><i className="mi" aria-hidden="true">chevron_left</i></button> : null}
            <img src={image.src} alt={image.caption} />
            {images.length > 1 ? <button type="button" aria-label="Next image" disabled={index === images.length - 1} onClick={() => step(1)}><i className="mi" aria-hidden="true">chevron_right</i></button> : null}
        </div>
    </dialog>;
}
