import { RetryButton } from '../../../ui/retry-button';
import { useId, useRef, type KeyboardEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Select } from '../../../ui/select';
import { useApiQuery } from '../../query';
import { FieldError } from './application-parts';
import { clampDob, orderCountries, type Country, type Dob } from './identity-rules';

const parts = [['day', 'Day', 0, 31, ''], ['month', 'Month', 0, 12, ''], ['year', 'Year', 1, 2030, ' y']] as const;

export function DobField({ value, onChange, error }: { value: Dob; onChange: (value: Dob) => void; error: string }) {
    const id = useId();
    const inputs = useRef<(HTMLInputElement | null)[]>([]);
    const keyUp = (event: KeyboardEvent<HTMLInputElement>, index: number, key: keyof Dob, min: number, max: number) => {
        if (event.key === 'ArrowRight' && index < 2) inputs.current[index + 1]?.focus();
        if (event.key === 'ArrowLeft' && index > 0) inputs.current[index - 1]?.focus();
        const clamped = clampDob(value[key], min, max);
        if (clamped !== value[key]) onChange({ ...value, [key]: clamped });
    };
    return <div className="fld" role="group" aria-labelledby={id}>
        <span className="lbl" id={id}>Date of Birth <em>*</em></span>
        <div className="dob">{parts.map(([key, label, min, max, extra], index) => <div className="dp" key={key}>
            <label htmlFor={`${id}-${key}`}>{label}</label>
            <div className={`inp${extra}${error ? ' bad' : ''}`}><input id={`${id}-${key}`} ref={element => { inputs.current[index] = element; }} className="f" inputMode="numeric" maxLength={key === 'year' ? 4 : 2} value={value[key]} onChange={event => onChange({ ...value, [key]: event.target.value.replace(/\D/g, '') })} onKeyUp={event => keyUp(event, index, key, min, max)} /></div>
        </div>)}</div>
        <FieldError text={error} />
    </div>;
}

function useCountries() {
    const nations = useApiQuery<string[]>('/accounts/nations', { staleTime: Infinity });
    const catalogue = useQuery({
        queryKey: ['countries'],
        queryFn: async (): Promise<Country[]> => {
            const response = await fetch('/countries.json');
            if (!response.ok) throw new Error(`Country catalogue returned ${response.status}`);
            return response.json() as Promise<Country[]>;
        },
        staleTime: Infinity,
        retry: false
    });
    const countries = catalogue.data ?? [];
    return { catalogue, countries: nations.data ? orderCountries(countries, nations.data) : countries };
}

export function flagUrl(country: Country): string {
    return `/flags/${country.code.toLowerCase()}.svg`;
}

export function NationField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const id = useId();
    const { countries, catalogue } = useCountries();
    const options = countries.map(country => ({ value: country.value, label: country.name, content: <span className="cty"><img className="fl" src={flagUrl(country)} alt="" width={24} height={16} />{country.name}</span> }));
    const shown = options.find(option => option.value === value);
    return <div className="fld">
        <label htmlFor={id}>Nation of Residence <em>*</em></label>
        <Select id={id} className={shown ? 'inp' : 'inp ph'} label="Nation of Residence" value={value} onChange={onChange} options={options}>
            <span className="f">{shown ? shown.content : catalogue.isPending ? 'Loading countries' : 'Select your nation'}</span>
            <i className="mi">expand_more</i>
        </Select>
        {catalogue.isError ? <div role="alert">Countries could not be loaded <RetryButton className="btn q sm" onRetry={() => catalogue.refetch()}>Retry countries</RetryButton></div> : null}
    </div>;
}
