import { useApiQuery } from '../../query';
import { PageFailed, PageLoading, QueryView } from '../../states';

type CatalogueTraining = { id: string; name: string; shortName?: string | null; categoryId?: string | null };
type TrainingCategory = { id: string; name: string };
type TrainingItem = { label: string; held: boolean };
type TrainingGroup = { name: string; held: number; total: number; ladder: boolean; items: TrainingItem[] };
type Held = { id: string; trainings: string[] };

const numbered = /^(.*?)(\d+)$/;
const labelOf = (training: CatalogueTraining) => training.shortName?.trim() || training.name;

function ladder(labels: string[]): boolean {
    if (labels.length < 2) return false;
    const parsed = labels.map(label => numbered.exec(label));
    if (parsed.some(item => !item)) return false;
    const prefix = parsed[0]![1];
    return parsed.every(item => item![1] === prefix);
}

function group(name: string, trainings: CatalogueTraining[], held: Set<string>): TrainingGroup[] {
    if (!trainings.length) return [];
    const labels = trainings.map(labelOf);
    const steps = ladder(labels);
    const items = trainings.map(training => ({ label: labelOf(training), held: held.has(training.id) }));
    if (steps) {
        items.sort((left, right) => Number(numbered.exec(left.label)![2]) - Number(numbered.exec(right.label)![2]));
        return [{ name, held: items.filter(item => item.held).length, total: items.length, ladder: true, items }];
    }
    const chips = items.filter(item => item.held);
    return chips.length ? [{ name, held: chips.length, total: items.length, ladder: false, items: chips }] : [];
}

function trainingGroups(catalogue: CatalogueTraining[], categories: TrainingCategory[], heldIds: string[]): TrainingGroup[] {
    const held = new Set(heldIds);
    const known = new Set(categories.map(category => category.id));
    const grouped = categories.flatMap(category => group(category.name, catalogue.filter(training => training.categoryId === category.id), held));
    const loose = catalogue.filter(training => !training.categoryId || !known.has(training.categoryId));
    return [...grouped, ...group('Other', loose, held)];
}

export function TrainingCard({ accountId }: { accountId: string }) {
    const heldPath = `/accounts/training?${new URLSearchParams([['ids', accountId]])}`;
    const held = useApiQuery<Held[]>(heldPath);
    const qualifications = useApiQuery<{ medic: boolean; engineer: boolean }>(`/accounts/${encodeURIComponent(accountId)}/qualifications`);
    const catalogue = useApiQuery<CatalogueTraining[]>('/trainings');
    const categories = useApiQuery<TrainingCategory[]>('/training-categories');
    const failed = held.isError || catalogue.isError || categories.isError;
    const pending = !failed && (held.isPending || catalogue.isPending || categories.isPending);
    const ids = held.data?.find(item => item.id === accountId)?.trainings ?? [];
    const groups = catalogue.data && categories.data ? trainingGroups(catalogue.data, categories.data, ids) : [];
    const count = groups.reduce((sum, item) => sum + item.held, 0);
    return <section className="pn rs" aria-labelledby="training-title">
        <h2 id="training-title">Training and qualifications{pending || failed ? null : <em className="cnt">{`${count} held`}</em>}</h2>
        {failed ? <PageFailed title="Training did not load" onRetry={() => Promise.all([held.refetch(), catalogue.refetch(), categories.refetch()])} />
            : pending ? <PageLoading shape="lines" label="Loading training" />
                : ids.length && groups.length ? <div className="tgs">{groups.map(item => <div className="tg" key={item.name}>
                    <div className="tgl"><span>{item.name}</span><em>{`${item.held}/${item.total}`}</em></div>
                    {item.ladder
                        ? <div className="lad">{item.items.map(step => <span className={step.held ? 'stp on' : 'stp'} role="img" aria-label={`${step.label}: ${step.held ? 'held' : 'not held'}`} key={step.label}><b>{step.label}{step.held ? <i aria-hidden="true"> ✓</i> : null}</b></span>)}</div>
                        : <div className="chw">{item.items.map(step => <span className="tch" key={step.label}>{step.label}</span>)}</div>}
                </div>)}</div>
                    : <p className="emp">No training recorded</p>}
        <QueryView query={qualifications} failed="Qualifications did not load" shape="lines">{data => {
            const names = [data.medic ? 'Medic' : null, data.engineer ? 'Engineer' : null].filter(Boolean);
            return names.length ? <div className="qrow"><span className="ql">Qualifications</span><div className="chw">{names.map(name => <span className="tch" key={name}>{name}</span>)}</div></div> : null;
        }}</QueryView>
    </section>;
}
