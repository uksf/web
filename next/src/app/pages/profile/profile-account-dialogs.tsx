import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { useAuth } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { settleAccountWrite, useApiMutation, useApiQuery } from '../../query';
import { CancelButton, DialogButtons, ProfileDialog } from './profile-dialog';
import { characterBlock, newDisplayName, passkeysPath, type Passkeys, type ProfileAccount, type Rank } from './profile-data';

export function NameDialog({ account, onClose }: { account: ProfileAccount; onClose: () => void }) {
    const ranks = useApiQuery<Rank[]>('/ranks');
    const change = useApiMutation<{ firstName: string; lastName: string }>('PUT', '/accounts/name');
    const original = { firstName: account.firstname ?? '', lastName: account.lastname ?? '' };
    const [name, setName] = useState(original);
    const [done, setDone] = useState(false);
    const rank = ranks.data?.find(item => item.name === account.rank)?.abbreviation ?? null;
    const displayName = newDisplayName(rank, name.firstName, name.lastName);
    const valid = !!name.firstName.trim() && !!name.lastName.trim();
    const changed = name.firstName !== original.firstName || name.lastName !== original.lastName;
    const field = (key: 'firstName' | 'lastName', id: string, label: string) => <div className="fld"><label htmlFor={id}>{label}</label><input id={id} className="inp" required value={name[key]} onChange={event => setName(current => ({ ...current, [key]: event.target.value.replace(characterBlock, '') }))} /></div>;
    const submit = () => {
        if (!valid || !changed || change.isPending) return;
        change.mutate(name, { onSuccess: () => setDone(true) });
    };
    if (done) {
        return <ProfileDialog icon="badge" title="Name changed" onClose={onClose}>
            <p>Please change your TeamSpeak name and Arma profile name to: <b>{displayName}</b></p>
            <DialogButtons><CancelButton label="Close" onClick={onClose} /></DialogButtons>
        </ProfileDialog>;
    }
    return <ProfileDialog icon="badge" title="Change name" onClose={onClose} onSubmit={submit}>
        <div className="fr">{field('firstName', 'first-name', 'First name')}{field('lastName', 'last-name', 'Last name')}</div>
        <p>Your new name will be <b>{displayName}</b></p>
        {change.error ? <p data-feedback-secret className="err" role="alert">{change.error.error}</p> : null}
        <DialogButtons><CancelButton onClick={onClose} /><BusyButton busy={change.isPending} className="btn sm" type="submit" disabled={!valid || !changed}>Change name</BusyButton></DialogButtons>
    </ProfileDialog>;
}

type PasswordKey = 'currentPassword' | 'password' | 'confirmation';
const currentField: [PasswordKey, string] = ['currentPassword', 'Current password'];
const newFields: [PasswordKey, string][] = [['password', 'New password'], ['confirmation', 'Confirm new password']];

export function PasswordDialog({ onClose }: { onClose: () => void }) {
    const auth = useAuth();
    const { api } = useCore();
    const client = useQueryClient();
    const navigate = useNavigate();
    const change = useMutation<unknown, ApiError, { currentPassword?: string; password: string }>({
        mutationFn: async body => {
            await api.request('PUT', '/accounts/password', body);
            auth.logout();
            await settleAccountWrite(client, 'PUT', '/accounts/password');
        }
    });
    const [values, setValues] = useState({ currentPassword: '', password: '', confirmation: '' });
    const [visible, setVisible] = useState<PasswordKey[]>([]);
    const hasPassword = useApiQuery<Passkeys>(passkeysPath).data?.hasPassword ?? true;
    const fields = hasPassword ? [currentField, ...newFields] : newFields;
    const matches = !!values.password && values.password === values.confirmation;
    const ready = matches && (!hasPassword || !!values.currentPassword);
    const submit = () => {
        if (!ready || change.isPending) return;
        change.mutate({ password: values.password, ...(hasPassword ? { currentPassword: values.currentPassword } : {}) }, { onSuccess: () => { onClose(); navigate('/login'); } });
    };
    return <ProfileDialog icon="lock" title="Change password" onClose={onClose} onSubmit={submit}>
        {fields.map(([key, label]) => <div className="fld" key={key}>
            <label htmlFor={key}>{label}</label>
            <div className="inp pwi"><input id={key} data-feedback-secret type={visible.includes(key) ? 'text' : 'password'} autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'} value={values[key]} onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} /><button type="button" className="mi pw" aria-label={`${visible.includes(key) ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible.includes(key)} onClick={() => setVisible(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key])}>{visible.includes(key) ? 'visibility_off' : 'visibility'}</button></div>
            {key === 'confirmation' && values.confirmation ? matches ? <small className="okm"><i className="mi" aria-hidden="true">check</i>The passwords match</small> : <small className="erm">The passwords do not match</small> : null}
        </div>)}
        {change.error ? <p data-feedback-secret className="err" role="alert">{change.error.error}</p> : null}
        <DialogButtons><CancelButton onClick={onClose} /><BusyButton busy={change.isPending} className="btn sm" type="submit" disabled={!ready}>Change password</BusyButton></DialogButtons>
    </ProfileDialog>;
}
