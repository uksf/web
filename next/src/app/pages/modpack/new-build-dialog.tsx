import { RetryButton } from '../../../ui/retry-button';
import { BusyButton } from '../../../ui/busy-button';
import { useState } from 'react';
import { Select } from '../../../ui/select';
import { Checkbox, ModpackDialog } from './dialog';
import type { NewBuild } from './types';

const noBranch = 'No branch';
const commitPattern = /^[a-fA-F0-9]{40}$/;

export function NewBuildDialog({
    branches,
    branchError,
    pending,
    onClose,
    onRetryBranches = () => undefined,
    onRun
}: {
    branches: string[];
    branchError?: string;
    pending: boolean;
    onClose: () => void;
    onRetryBranches?: () => unknown;
    onRun: (build: NewBuild) => void;
}) {
    const options = [noBranch, ...branches];
    const [configuration, setConfiguration] = useState('Development');
    const [branch, setBranch] = useState(noBranch);
    const [commit, setCommit] = useState('');
    const [force, setForce] = useState({ ace: false, acre: false, air: false });
    const commitInvalid = !!commit && !commitPattern.test(commit);
    const both = branch !== noBranch && !!commit;
    const valid = !commitInvalid && !both && (branch !== noBranch || !!commit);
    const run = () => {
        if (valid) onRun({ reference: branch !== noBranch ? branch : commit, ...force, configuration: configuration.toLowerCase() });
    };
    return (
        <ModpackDialog
            title="New build"
            icon="build"
            description="Select a branch or enter a commit ID to run a new build from"
            onClose={onClose}
            onSubmit={run}
            footer={
                <div className="qft">
                    <button type="button" className="qb s" onClick={onClose}>
                        Cancel
                    </button>
                    <BusyButton busy={pending} type="submit" className="qb p" disabled={!valid}>
                        Run
                    </BusyButton>
                </div>
            }
        >
            <div className="qfm">
                {branchError ? (
                    <div className="qerr" role="alert">
                        <span data-feedback-secret>{branchError}</span>
                        <RetryButton className="qb s" onRetry={onRetryBranches}>
                            Try again
                        </RetryButton>
                    </div>
                ) : null}
                <div className="qfl">
                    <label id="build-configuration">Configuration</label>
                    <Select className="qin" iconClassName="qmi" label="Configuration" value={configuration} options={['Development', 'Release']} onChange={setConfiguration} />
                </div>
                <div className="qfl">
                    <label id="build-branch">Branch</label>
                    <Select className="qin" iconClassName="qmi" label="Branch" value={branch} options={options} onChange={setBranch} />
                </div>
                <div className="qor">or</div>
                <div className="qfl">
                    <label htmlFor="commit-id">Commit ID</label>
                    <input
                        id="commit-id"
                        className="qin"
                        placeholder="Full 40 character commit ID"
                        value={commit}
                        aria-invalid={commitInvalid || both || undefined}
                        aria-describedby={commitInvalid || both ? 'commit-error' : undefined}
                        onChange={(event) => setCommit(event.target.value.trim())}
                    />
                    {commitInvalid ? (
                        <span className="qerr" id="commit-error">
                            Commit ID format is invalid
                        </span>
                    ) : both ? (
                        <span className="qerr" id="commit-error">
                            Cannot select both a branch and a commit ID
                        </span>
                    ) : null}
                </div>
                {(['ace', 'acre', 'air'] as const).map((key) => {
                    const label = `Force ${key === 'air' ? 'Air' : key.toUpperCase()} build`;
                    return (
                        <div className="qfl" key={key}>
                            <span className="qck">
                                <Checkbox label={label} checked={force[key]} onChange={(checked) => setForce({ ...force, [key]: checked })} />
                                {label}
                            </span>
                        </div>
                    );
                })}
            </div>
        </ModpackDialog>
    );
}
