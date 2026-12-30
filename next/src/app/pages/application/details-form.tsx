import { BusyButton } from '../../../ui/busy-button';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Select } from '../../../ui/select';
import type { ApplicantAccount } from './application-data';
import { AreaField, Check, Panel, Tiles } from './application-parts';

export const referenceOptions = ['Recruiter', 'Steam', 'Reddit', 'YouTube', 'Instagram', 'Google', 'Arma 3 Discord', 'Friend', 'Other'] as const;
export const roleOptions = ['NCO', 'Officer', 'Aviation', 'Medic'] as const;

export type Details = { name: string; armaExperience: string; unitsExperience: string; background: string; militaryExperience: boolean; reference: string; rolePreferences: string[] };

export function detailsFrom(account: ApplicantAccount): Details {
    return {
        name: '',
        armaExperience: account.armaExperience ?? '',
        unitsExperience: account.unitsExperience ?? '',
        background: account.background ?? '',
        militaryExperience: !!account.militaryExperience,
        reference: account.reference ?? '',
        rolePreferences: account.rolePreferences ?? []
    };
}

function normalised(details: Details): Details {
    const known = roleOptions.filter(option => details.rolePreferences.includes(option));
    const legacy = details.rolePreferences.filter(option => !roleOptions.some(knownOption => knownOption === option));
    return { ...details, rolePreferences: [...known, ...legacy] };
}

const counter = (value: string, max: number, from: number) => value.length > from ? `${value.length} / ${max}` : undefined;

function ReferenceField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const id = useId();
    return <div className="fld"><label htmlFor={id}>Where did you hear about UKSF? <em>*</em></label><Select id={id} className={value ? 'inp' : 'inp ph'} label="Where did you hear about UKSF?" value={value} onChange={onChange} options={referenceOptions}><span className="f">{value || 'Select one'}</span><i className="mi">expand_more</i></Select></div>;
}

export function DetailsForm({ initial, label, onSubmit, pending, spin = pending, requireChange = false, actions, ariaLabel }: { initial: Details; label: string; onSubmit: (details: Details) => void; pending: boolean; spin?: boolean; requireChange?: boolean; actions?: ReactNode; ariaLabel: string }) {
    const [values, setValues] = useState(initial);
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const set = <K extends keyof Details>(key: K) => (value: Details[K]) => { setValues(current => ({ ...current, [key]: value })); setTouched(current => ({ ...current, [key]: true })); };
    const errors = {
        armaExperience: values.armaExperience ? '' : 'Details about your Arma experience are required',
        unitsExperience: values.unitsExperience ? '' : 'Details about your past Arma unit experience is required',
        background: values.background ? '' : 'Some background info about yourself is required'
    };
    const shown = (key: keyof typeof errors) => touched[key] ? errors[key] : '';
    const changed = JSON.stringify(normalised(values)) !== JSON.stringify(normalised(initial));
    const ready = !pending && !Object.values(errors).some(Boolean) && !!values.reference && (!requireChange || changed);
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (values.name || !ready) return;
        onSubmit(normalised(values));
    };
    return <form className="stack details" onSubmit={submit} aria-label={ariaLabel} noValidate>
        <input type="text" className="app-honeypot" name="formName" tabIndex={-1} autoComplete="off" aria-hidden="true" value={values.name} onChange={event => setValues({ ...values, name: event.target.value })} />
        <fieldset className="dset" disabled={pending}>
            <Panel title="Your experience">
                <AreaField label="How much experience do you have playing Arma?" required maxLength={500} value={values.armaExperience} onChange={set('armaExperience')}
                    hint={counter(values.armaExperience, 500, 200)} error={shown('armaExperience')} />
                <AreaField label="Other units - have you ever been in an Arma unit? Which?" required maxLength={250} value={values.unitsExperience} onChange={set('unitsExperience')}
                    hint={counter(values.unitsExperience, 250, 200)} error={shown('unitsExperience')} />
                <Check label="Are you or have you ever been a member of the military?" checked={values.militaryExperience} onChange={set('militaryExperience')} />
            </Panel>
            <Panel title="About you">
                <AreaField label="Personal background - tell us a little about yourself" required maxLength={500} value={values.background} onChange={set('background')}
                    hint={counter(values.background, 500, 400)} error={shown('background')} />
            </Panel>
            <Panel title="Role preferences">
                <p className="lead small">These options exist to give us an idea of what kind of role you are interested in. There is no guarantee you will be admitted to any of these programmes</p>
                <Tiles label="Role preferences" labels={roleOptions} selected={values.rolePreferences} onChange={set('rolePreferences')} />
            </Panel>
            <Panel title="Finally"><ReferenceField value={values.reference} onChange={set('reference')} /></Panel>
        </fieldset>
        <div className="nav2">{actions}<span className="sp" /><BusyButton busy={pending} spin={spin} type="submit" className={ready ? 'btn' : 'btn off'} disabled={!ready}>{label}</BusyButton></div>
    </form>;
}
