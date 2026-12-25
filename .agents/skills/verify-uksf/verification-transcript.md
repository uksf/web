# Verification transcript

Generated 2026-12-25T21:28:19Z on the Linux host by the verify-uksf maintainer pass, from the web worktree root. Each `$` line is the exact command the script ran through `eval`, followed by its output and exit status. The variables are:

- `A`: the uksf/api checkout.
- `CHK`: `~/.pi/agent/skills/maintain-verification-skill/scripts/surface-check.mjs`, the checker that SKILL.md names under Entry-point coverage.
- `O`: a scratch folder for this run's output.
- `S`: `.agents/skills/verify-uksf/scripts`. `F`: `.agents/skills/verify-uksf/features`.

```text
## Web revisions
$ git rev-parse origin/main
567dea484632277f337f8f6944b503e8806df6f6
[exit 0]

$ git merge-base HEAD origin/main
567dea484632277f337f8f6944b503e8806df6f6
[exit 0]

$ git diff --stat $(git merge-base HEAD origin/main) -- $S
[exit 0]

## API revision
$ git -C "$A" rev-parse origin/main
3b9c5ddfe3f77b0647fd6d12715e83f1d9a39270
[exit 0]

## Surface reader against API origin/main
$ node $S/surface.mjs --api-repo "$A" --api-ref origin/main > "$O/surface.txt"
[exit 0]

$ wc -l < "$O/surface.txt"
503
[exit 0]

## Checker on the candidate feature files
$ node "$CHK" $F < "$O/surface.txt"
{"total":503,"mapped":72,"unmapped":430,"excluded":1,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Checker on the base feature files
$ git archive $(git merge-base HEAD origin/main) $F | tar -x -C "$O/base"
[exit 0]

$ node "$CHK" "$O/base/$F" < "$O/surface.txt"
{"total":503,"mapped":70,"unmapped":432,"excluded":1,"unclaimed":[],"stale":[],"unverified":[],"unparsed":[]}
[exit 0]

## Table tests
$ (node --test $S/surface-lib.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 7
# pass 7
# fail 0
[exit 0]

$ (node --test $S/surface-api.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 4
# pass 4
# fail 0
[exit 0]

$ (node --test $S/surface-api-build.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 19
# pass 19
# fail 0
[exit 0]

$ (node --test $S/pin-api-sdk.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 9
# pass 9
# fail 0
[exit 0]

$ (node --test $S/verify-lib.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 5
# pass 5
# fail 0
[exit 0]

$ (node --test $S/drive-checks.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 17
# pass 17
# fail 0
[exit 0]

$ (node --test $S/next-site.test.mjs 2>&1 | grep -E '^# (tests|pass|fail)'; exit ${PIPESTATUS[0]})
# tests 30
# pass 30
# fail 0
[exit 0]
```

## Live drives

This table lists each `result.json` that the drives wrote on 2026-12-25, in run order. Web base `567dea48`, API `3b9c5ddf`, database `devLocal`. Each drive ran as `node $S/drive-<name>.mjs "$R" "$ID" "$S"`, and `signup` and `application-details` ran as `drive-signup.mjs` with `--details`. Every run used the committed scripts.

| Drive | Run | Result |
|---|---|---|
| application-details | `v20261225211356-a9bac7dbfd53ded3` | pass |
| signup | `v20261225211356-a9bac7dbfd53ded3` | pass |
| mission | `v20261225211356-a9bac7dbfd53ded3` | pass |
| reinstatement | `v20261225211356-a9bac7dbfd53ded3` | stops before its write, control visible |
| availability | `v20261225211356-a9bac7dbfd53ded3` | stops before its write, control visible |
| server | `v20261225211356-a9bac7dbfd53ded3` | pass |
| unit | `v20261225211356-a9bac7dbfd53ded3` | pass |
| build | `v20261225211356-a9bac7dbfd53ded3` | pass |
| steam | `v20261225211637-1ca072d8d62a6705` | pass |
| feedback | `v20261225211637-1ca072d8d62a6705` | pass |
| lifecycle | `v20261225211637-1ca072d8d62a6705` | pass |
| steam | `v20261225212535-3e7e77589407ac06` | pass |

Four more runs carried hand-written probes that are not part of this skill. They checked the statements that the drivers do not reach:

| Run | Observed |
|---|---|
| `v20261225212041-4a57c86484469162` | Password mode with no passkey support. The probe then stopped, because its own funnel events existed before the sign-up. The next run removed those 3 events with `verify-cleanup.cs` and counted 0 left. |
| `v20261225212119-b2886aa63c38a331` | Password mode, a Steam return with a made-up code, the React recruitment switches, a repeated lifecycle report, and a repeated `seq`. |
| `v20261225212237-00d9adc3dd31ff81` | The taken-value refusals in the unit and server editors. |
| `v20261225212420-afa30ba759a84022` | The 403 and 400 answers to an availability write, a duplicate short name and a taken name sent to `PUT /units/{id}`, the Steam prompt, and a React Steam start that did not reach Steam. The API log recorded `Return origin is not allowed`. The doctor after this probe failed 1 check, and the kept log does not name it. |

Run `v20261225211128-fe068e642f100129` failed its first doctor on the 401 check with `000`, while other agents ran on the host, so it drove nothing. The next `up` was healthy. In run `v20261225212535-3e7e77589407ac06` two doctors after the Steam drive failed only the connection check, on one connection to the address of `steamcommunity.com`. After `down`, `cleanup.json` counted 0 remaining records in the 6 runs that created records under their own manifest.
