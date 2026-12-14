import { useSearchParams } from 'react-router-dom';
import { useApiQuery } from '../app/query';
import { QueryView } from '../app/states';

export default function StatesHarness() {
    const [params] = useSearchParams();
    const query = useApiQuery<{ name: string }>(params.get('path'));
    return <QueryView query={query} failed="The record did not load" notFound={{ title: 'Record not found', detail: 'It may have been deleted', back: { label: 'Back to home', to: '/home' } }}>
        {data => <p data-testid="record">{data.name}</p>}
    </QueryView>;
}
