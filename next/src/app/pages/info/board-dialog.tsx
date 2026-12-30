import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useRef, useState } from 'react';
import { useCore } from '../../core-context';
import { useApiMutation, useApiQuery } from '../../query';
import { ChipPicker, Checkbox } from './chip-picker';
import { boardColours, boardPath, useMembers, useUnits, type Board, type BoardRequest } from './info-api';
import { Modal } from './overlay';

type Values = { name: string; color: string; units: string[]; members: string[]; expandToSubUnits: boolean };

const blank: Values = { name: '', color: boardColours[4], units: [], members: [], expandToSubUnits: true };

function fromBoard(board: Board): Values {
    return { name: board.name, color: board.color ?? boardColours[4], units: board.permissions.units, members: board.permissions.members, expandToSubUnits: board.permissions.expandToSubUnits };
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every(value => b.includes(value));

function changed(values: Values, board: Board | undefined) {
    if (!board) return false;
    const initial = fromBoard(board);
    return values.name !== initial.name || values.color !== initial.color || values.expandToSubUnits !== initial.expandToSubUnits || !sameSet(values.units, initial.units) || !sameSet(values.members, initial.members);
}

export function BoardDialog({ boardId, onClose, onSaved }: { boardId: string | null; onClose: () => void; onSaved: () => void }) {
    const { messages } = useCore();
    const board = useApiQuery<Board>(boardId ? boardPath(boardId) : null, { staleTime: 0 });
    const units = useUnits();
    const members = useMembers();
    const [values, setValues] = useState(blank);
    const initialized = useRef<string | null>(null);
    const [open, setOpen] = useState(true);
    const create = useApiMutation<BoardRequest>('POST', '/boards');
    const update = useApiMutation<BoardRequest & { labels: string[] }>('PUT', () => boardPath(boardId ?? ''));
    useEffect(() => {
        if (board.data && board.data.id === boardId && initialized.current !== boardId) {
            initialized.current = boardId;
            setValues(fromBoard(board.data));
        }
    }, [board.data, boardId]);
    const change = (next: Partial<Values>) => setValues({ ...values, ...next });
    const ready = !!values.name.trim() && (boardId ? changed(values, board.data) : true);
    const busy = create.isPending || update.isPending;
    const save = () => {
        if (!ready || busy) return;
        const body = { name: values.name, color: values.color, permissions: { units: values.units, members: values.members, expandToSubUnits: values.expandToSubUnits } };
        const handlers = { onSuccess: onSaved, onError: (error: { error: string }) => messages.failed(error.error) };
        if (boardId) update.mutate({ ...body, labels: board.data?.labels ?? [] }, handlers);
        else create.mutate(body, handlers);
    };
    const title = boardId ? 'Board settings' : 'Create board';
    return <Modal label={title} className="dlg3 bdlg" onClose={onClose} form={save}>
        <div className="dh"><span className="ttl3">{title}</span><span className="f" /><button type="button" className="ib icb lg" aria-label="Close" onClick={onClose}><i className="mi">close</i></button></div>
        <div className="dbd">
                        <div className="cf"><label htmlFor="board-name">Board name</label><div className="inp2">
                <input id="board-name" className={values.name ? 'v' : ''} placeholder="Name" value={values.name} onChange={event => change({ name: event.target.value })} /><span className="f" /></div></div>
                        <div className="cf"><label>Colour</label>
                <div className="sws">{boardColours.map(colour => <button type="button" key={colour} className={`sw${values.color === colour ? ' on' : ''}`}
                    style={{ background: colour }} aria-label={`Select colour ${colour}`} aria-pressed={values.color === colour} onClick={() => change({ color: colour })}
                    />)}</div>
                </div>
            <div className="pp"><button type="button" className="ph2" aria-expanded={open} onClick={() => setOpen(!open)}><b>Permissions</b><span className="f" /><i className="mi">{open ? 'expand_less' : 'expand_more'}</i></button>
                {open ? <><p className="hint3">Select units and/or individual members who can use this board. Admins always have access</p>
                    <div className="pgrid">
                                                <div className="cfs">
                            <ChipPicker label="Units" placeholder="Select units" options={(units.data ?? []).map(unit => ({ value: unit.id, label: unit.name }))} selected={values.units} onChange={next => change({ units: next })} />
                            <Checkbox label="Expand to sub-units" checked={values.expandToSubUnits} onChange={checked => change({ expandToSubUnits: checked })} /></div>
                                                <div className="cfs">
                            <ChipPicker label="Members" placeholder="Select members" options={(members.data ?? []).map(member => ({ value: member.id,
                                label: member.displayName }))} selected={values.members} onChange={next => change({ members: next })} />
                            </div>
                    </div></> : null}
            </div>
        </div>
                <div className="dft2"><button type="button" className="gb" onClick={onClose}>Cancel</button><span className="f" />
            <BusyButton busy={busy} type="submit" disabled={!ready} className={`gd${ready ? '' : ' off2'}`}>{boardId ? 'Save' : 'Create'}</BusyButton></div>
    </Modal>;
}
