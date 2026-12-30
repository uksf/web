import { BusyButton } from '../../../ui/busy-button';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCore } from '../../core-context';
import { useSetApiData } from '../../query';
import { useCall } from './call';
import { Markdown } from './markdown';
import { Menu, type MenuItem } from './menu';
import { fromEditable, patchRelease, releasesPath, toEditable, useDownload } from './releases-data';
import { fullDate } from './status';
import type { GameDataExport, Release } from './types';

function ExportMenu({ release, data }: { release: Release; data: GameDataExport }) {
    const download = useDownload();
    const items: MenuItem[] = [
        ...(data.hasConfig ? [{ key: 'config', label: 'Config', onSelect: () => void download(release.version, 'config') }] : []),
        ...(data.hasCbaSettings ? [{ key: 'cba', label: 'CBA Settings', onSelect: () => void download(release.version, 'cba-settings') }] : []),
        ...(data.hasCbaSettingsReference ? [{ key: 'reference', label: 'Settings Reference', onSelect: () => void download(release.version, 'cba-settings-reference') }] : [])
    ];
    return (
        <Menu
            className="gb"
            label="Data export"
            items={items}
            trigger={
                <>
                    <i className="mi">download</i>Data export<i className="mi">arrow_drop_down</i>
                </>
            }
        />
    );
}

function DraftActions({
    release,
    editing,
    preview,
    busy,
    releasing,
    onEdit,
    onPreview,
    onDiscard,
    onSave,
    onRegenerate,
    onRelease
}: {
    release: Release;
    editing: boolean;
    preview: boolean;
    busy: boolean;
    releasing: boolean;
    onEdit: () => void;
    onPreview: (preview: boolean) => void;
    onDiscard: () => void;
    onSave: () => void;
    onRegenerate: () => void;
    onRelease: () => void;
}) {
    if (editing) {
        return (
            <>
                <span className="mseg" role="tablist" aria-label="Changelog view">
                    <button type="button" role="tab" aria-selected={!preview} className={preview ? '' : 'on'} onClick={() => onPreview(false)}>
                        Write
                    </button>
                    <button type="button" role="tab" aria-selected={preview} className={preview ? 'on' : ''} onClick={() => onPreview(true)}>
                        Preview
                    </button>
                </span>
                <button type="button" className="gb" disabled={busy} onClick={onDiscard}>
                    Discard changes
                </button>
                <BusyButton busy={busy} type="button" className="gd" onClick={onSave}>
                    Save draft
                </BusyButton>
            </>
        );
    }
    return (
        <>
            <BusyButton busy={busy} spin={busy && !releasing} type="button" className="gb" onClick={onRegenerate}>
                <i className="mi">autorenew</i>Regenerate changelog
            </BusyButton>
            <button type="button" className="gb" disabled={busy} onClick={onEdit}>
                <i className="mi">edit</i>Edit draft
            </button>
            <BusyButton busy={busy} spin={busy && releasing} type="button" className="gd" aria-label={`Release ${release.version}`} onClick={onRelease}>
                <i className="mi">rocket_launch</i>Release
            </BusyButton>
        </>
    );
}

export function ReleaseDetail({ release, admin, exportData }: { release: Release; admin: boolean; exportData?: GameDataExport }) {
    const navigate = useNavigate();
    const { messages } = useCore();
    const setData = useSetApiData();
    const call = useCall<Release>();
    const [editing, setEditing] = useState(false);
    const [preview, setPreview] = useState(false);
    const [text, setText] = useState('');
    useEffect(() => {
        setEditing(false);
        setPreview(false);
    }, [release.version]);
    const patch = (updated: Release) => setData<Release[]>(releasesPath, (current) => patchRelease(current, updated));
    const path = `/modpack/releases/${encodeURIComponent(release.version)}`;
    const save = () => {
        const changelog = fromEditable(text);
        call.mutate(
            { method: 'PATCH', path, body: { ...release, changelog } },
            {
                onSuccess: (updated) => {
                    patch(updated);
                    setEditing(false);
                    setPreview(false);
                },
                onError: (error) => messages.failed(error.error)
            }
        );
    };
    const regenerate = () =>
        call.mutate(
            { method: 'PUT', path: `${path}/changelog`, body: {} },
            {
                onSuccess: patch,
                onError: (error) => messages.failed(error.error)
            }
        );
    const publish = () =>
        call.mutate(
            { method: 'PUT', path, body: {} },
            {
                onSuccess: () => navigate(`/modpack/builds-rc?version=${encodeURIComponent(release.version)}&log=true`),
                onError: (error) => messages.failed(error.error)
            }
        );
    const shown = editing && preview ? fromEditable(text) : release.changelog;
    return (
        <section className="pn mrd" aria-label={`Release ${release.version}`}>
            <div className="mrh">
                <div className="hd big">{release.version}</div>
                {release.isDraft ? <span className="dr">Draft</span> : null}
                <small>{release.isDraft ? `Created ${fullDate(release.timestamp)}` : `Released ${fullDate(release.timestamp)}`}</small>
                <span className="f" />
                {admin && release.isDraft ? (
                    <DraftActions
                        release={release}
                        editing={editing}
                        preview={preview}
                        busy={call.isPending}
                        releasing={call.variables?.path === path}
                        onEdit={() => {
                            setText(toEditable(release.changelog));
                            setEditing(true);
                        }}
                        onPreview={setPreview}
                        onDiscard={() => {
                            setEditing(false);
                            setPreview(false);
                            setText('');
                        }}
                        onSave={save}
                        onRegenerate={regenerate}
                        onRelease={publish}
                    />
                ) : null}
                {admin && !release.isDraft && exportData ? <ExportMenu release={release} data={exportData} /> : null}
            </div>
            {editing && !preview ? (
                <>
                    <textarea
                        className="mta"
                        aria-label="Changelog"
                        placeholder="Changelog"
                        maxLength={5000}
                        disabled={call.isPending}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                    />
                    <div className="mcount">{`${text.length.toLocaleString('en-GB')} / 5,000`}</div>
                </>
            ) : (
                <Markdown text={shown} />
            )}
        </section>
    );
}
