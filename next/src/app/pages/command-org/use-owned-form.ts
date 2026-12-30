import { useRef, useState } from 'react';

type Opened<T> = { id: number; value: T };

export function useOwnedForm<T>(slotOf: (value: T) => string) {
    const [opened, setOpened] = useState<Opened<T> | null>(null);
    const [sender, setSender] = useState<number | null>(null);
    const lastId = useRef(0);
    const show = (value: T | null) => {
        if (value === null) { setOpened(null); return; }
        const id = ++lastId.current;
        setOpened(current => ({ id: current && slotOf(current.value) === slotOf(value) ? current.id : id, value }));
    };
    const begin = () => {
        if (!opened) throw new Error('No form is open to send from');
        const { id } = opened;
        setSender(id);
        return { close: () => setOpened(current => current?.id === id ? null : current), end: () => setSender(null) };
    };
    return {
        value: opened?.value ?? null,
        sending: sender !== null,
        spin: opened !== null && opened.id === sender,
        show,
        amend: (value: T) => setOpened(current => current && { ...current, value }),
        closeWhere: (matches: (value: T) => boolean) => setOpened(current => current && matches(current.value) ? null : current),
        begin
    };
}
