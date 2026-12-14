import { useEffect, useId, type CSSProperties, type ReactNode } from 'react';

const confirmBox = { width: 460, marginLeft: -188 } as CSSProperties;
const button36 = { height: 36, borderRadius: 6 } as CSSProperties;

function useEscape(onClose: () => void) {
    useEffect(() => {
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', close);
        return () => document.removeEventListener('keydown', close);
    }, [onClose]);
}

export type Confirm = { icon: ReactNode; title: string; lead: string; detail: string; action: ReactNode };

export function ConfirmDialog({ confirm, onCancel, onConfirm }: { confirm: Confirm; onCancel: () => void; onConfirm: () => void }) {
    const title = useId();
    useEscape(onCancel);
    return <>
        <div className="ovl" onClick={onCancel} />
        <div className="dlg3 cc" role="alertdialog" aria-modal="true" aria-labelledby={title} style={confirmBox}><span className="cic">{confirm.icon}</span><h3 id={title}>{confirm.title}</h3><div className="dbd"><p className="cbd"><b>{confirm.lead}</b><br />{confirm.detail}</p></div><div className="cft"><button type="button" className="b2" onClick={onCancel}>Cancel</button><button type="button" className="b1 red" onClick={onConfirm}>{confirm.action}</button></div></div>
    </>;
}

export function KillAllDialog({ count, saving, onCancel, onKill }: { count: number; saving: string; onCancel: () => void; onKill: () => void }) {
    const title = useId();
    useEscape(onCancel);
    return <div className="ovl c154"><div className="dlc" role="alertdialog" aria-modal="true" aria-labelledby={title}><span className="ic red"><i className="mi">dangerous</i></span><h3 id={title}>{`Kill all ${count} Arma instances?`}</h3><p>{`${saving} is still saving. Killing all ${count} now loses any persistence data that has not reached the API`}</p><div className="dlf row" style={{ display: 'flex', gap: 10 }}><button type="button" className="bt s " style={button36} onClick={onCancel}>Cancel</button><button type="button" className="bt rf " style={button36} onClick={onKill}>{`Kill ${count} instances`}</button></div></div></div>;
}

export const deleteVoice = (name: string, id: string, moods: number): Confirm => ({ icon: <i className="mi dlx">delete_outline</i>, title: `Delete ${name}?`, lead: `Deletes ${name} and its ${moods} moods`, detail: `NPCs that use ${id} fall back to the default voice`, action: <><i className="mi">delete_outline</i>Delete voice</> });
export const stopServer = (name: string, players: number): Confirm => ({ icon: <i className="mi">stop_circle</i>, title: `Stop ${name}?`, lead: `${players} players are still on ${name}`, detail: 'Stopping the server disconnects them', action: 'Stop server' });
export const deleteServer = (name: string): Confirm => ({ icon: <i className="mi dlx">delete_outline</i>, title: `Delete ${name}?`, lead: `Deletes the ${name} server and its settings`, detail: 'Mission files stay', action: <><i className="mi">delete_outline</i>Delete server</> });
