# Nurul Huda change register

All three requests are proposals against v1.0 (`dff3798`). Record a decision for each before implementation. The paths below are starting points for impact analysis.

## CR-001 · Admin theme and navigation

**Goal.** Help administrators distinguish actions and locate modules. Use green for primary actions and yellow for highlights. Keep visible text alongside Lucide icons.

**Scope.** Trace navigation from `src/pages/admin/AdminPage.tsx` and `src/components/AdminDashboard.tsx`. Scope colour tokens in `src/index.css` to the admin area. No schema change.

**Acceptance.** Compare desktop and mobile screenshots at the same widths. Tab through controls and verify focus, labels, contrast and active states. Check that role visibility, routes and public pages remain unchanged.

**Rollback.** Revert the scoped style and icon changes together. Compare with the original navigation screenshots.

## CR-002 · User avatars, event approval and weekly backups

**Goal.** Identify users visually, prevent unreviewed events from appearing publicly and recover application data after loss. Track all three parts under CR-002 with separate commits and rollback steps.

1. **Avatars.** Inspect the existing user image field and session mapping in `src/lib/auth.ts` before adding schema. Update `src/components/UserManagement.tsx` and `UserRow.tsx`. Restrict writes to authorised users, validate image type and size, and display initials when an image is absent or fails. Check replacement, removal, unauthorised edits and pagination.
2. **Approval.** `src/components/EventsManager.tsx` writes directly to Supabase. Propose a separate approval state (pending, approved, rejected), reviewer ID and review timestamp. Confirm reviewer roles and how sessions map to database permissions. Enforce transitions and public visibility at the trusted API or database boundary. Check `EventsSection.tsx`, `EventCalendar.tsx` and `src/pages/EventsPage.tsx` for other read paths.

**Migration and release.** Inventory existing policies and event rows in staging. Confirm which existing events are already public before backfilling. Default new submissions to pending. Test that a submitter cannot self-approve, that public queries exclude pending and rejected rows, and that approval publishes the event. Agree how edits affect approval before release.

**Rollback.** Disable submissions if needed, retain visibility restrictions, export review history privately and roll back the UI. Keep additive fields until no deployed client needs them. Reconcile orphaned avatar files before deletion.

### 3. Weekly database backup and restore test

First document existing provider backups and the gap this job addresses.

**Scope.** Proposed private scheduled job and restore runbook. Agree on schedule, time zone, retention, authorised operators and storage location. Separate database records from Storage objects. A database dump alone cannot recover uploaded files. No application schema change expected.

**Acceptance.** Use a disposable database with synthetic records. Run the job, verify encrypted storage and restore into a second empty instance. Compare counts and sample relationships, record recovery time and simulate a failed run to verify notification. Keep credentials, dumps and sensitive logs out of Git and public CI artifacts.

**Rollback.** Pause scheduling, revoke job access and retain the last verified backup under the agreed retention policy.

## CR-003 · Automated regression tests and coverage

**Goal.** Achieve at least 90% aggregate line coverage across the application modules changed by CR-001 and CR-002. Report whole-project coverage separately. No baseline percentage has been measured.

**Scope.** Before writing tests, record the exact production file list from both feature diffs against v1.0. Count all executable lines in those files, including files never imported by tests. Document exclusions for generated code, declarations and non-executable assets. Verify SQL policies and backup jobs separately through integration checks.

**Implementation.** Add Vitest, React Testing Library, a DOM test environment and V8 coverage. Update package.json and the lockfile. Use synthetic fixtures, mock external clients and isolate tests from local environment files. Generate a baseline and final report with the same scope. Configure a failing threshold below 90% for the scoped run.

| Case | Expected result |
|---|---|
| Dashboard access | Deny ordinary users. Show member management only to superadmins. |
| Avatar lifecycle | Show initials for missing images. Accept valid updates and reject invalid or unauthorised changes. |
| Event review | Keep pending and rejected events private. Deny self-approval. Publish after authorised approval. |
| Backup recovery | Restore synthetic records in isolation and verify failure notifications. |

**Acceptance.** All tests pass. Attach the revision, file list, covered and total executable lines, threshold result and full-project report. Review uncovered branches and record remaining risks. Verify the threshold fails on a deliberately insufficient test run.

**Rollback.** Revert the test configuration, scripts, development dependencies and CI check together. No production schema changes.

## Change Control Board decision log

| ID | Requester / date | Owner | Independent reviewer | Decision / rationale / date | PR and test evidence |
|---|---|---|---|---|---|
| CR-001 | [enter] | [assign] | [assign] | Pending | [link] |
| CR-002 | [enter] | [assign] | [assign] | Pending | [link] |
| CR-003 | [enter] | [assign] | [assign] | Pending | [link] |

Proposed process

1. The requester presents scope, effort, dependencies, privacy risks, tests and rollback. The SCM lead records the group's decision to approve, defer or reject with reasons. Return scope changes for review.
2. Start approved work from develop. Include the CR ID in semantic commits, for example `feat(events): require approval before publication (CR-002)`.
3. A teammate reviews the diff and tests. Resolve comments, repeat checks after fixes and record approval against the final revision. Rotate reviewers so all three members participate.
4. Merge into develop and repeat the eight baseline checks recorded in `docs/baseline/Baseline-v1.0.md`. Compare build and lint results with the recorded baseline. Investigate new failures before promotion.
5. Review develop into master. Tag the verified release commit v2.0 only after sign-off. Preserve v1.0 and record both commit IDs.
