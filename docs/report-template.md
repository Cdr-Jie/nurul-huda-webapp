# KK45103 · Masjid Nurul Huda Management System

Working companion to Group Project v2.docx. Keep the existing introduction, team table and Figures 3.1–3.5. Replace bracketed prompts with verified evidence before PDF export.

## 2 · Task 1 — Program understanding

Add to the existing discussion

- [Identify the non-owner lead and explain how the team selected them.]
- [Connect a Brooks hypothesis or Shneiderman comprehension step to an actual tool observation. Describe what changed in the team's understanding.]
- [Record a walkthrough date, attendees, shared artifact and a question resolved by another member.]

## 3 · Task 2 — Reverse engineering

### 3.2 Structural architecture

Figure 3.6 — [Insert recovered component diagram with packages, interfaces and dependency arrows. Record tool, revision and exclusions.]

| Component | Responsibility | Interface and direction | File and lines | Figure reference |
|---|---|---|---|---|
| [name] | [observed behaviour] | [caller → provider] | [permalink] | [label] |

### 3.3 Dependency matrix and data flow

[Insert tool export. Define what a row, column, zero and nonzero cell mean. Explain one strongly coupled pair and one maintenance consequence.]

Figure 3.7 — [Trace one operation from UI action to persistence and back. Check whether it uses the server or calls Supabase directly. Mark permission checks and failure paths.]

### 3.4 Recovered functional specification

Repeat for features A, B and C in the draft. Replace the unfinished bracket at the end of C.

| Actor and precondition | Action | Annotated source excerpt and revision | Data read or written | Result and failure case |
|---|---|---|---|---|
| [role] | [trigger] | [snippet and permalink] | [store and operation] | [observed result] |

## 4 · Task 3 — Configuration management and change control

### 4.1 Leblang's four components

| Component | Evidence to include |
|---|---|
| Version control | [Branch graph, ownership, review rules and baseline hashes] |
| System building | [package-lock.json, npm ci, TypeScript project flags, Vite build, automation log and output] |
| Environment management | [OS, Node and npm versions, staging configuration and dependencies without secret values] |
| Process control | [CCB membership, decision criteria, approval record and release authority] |

### 4.2 Change requests and impact

Use the [change register](change-control.md). For each request attach [decision], [affected files and callers], [before/after schema or reason unchanged], [migration and rollback test], [effort and residual risk].

### 4.3 Regression audit

For CR-003, record [baseline and final revisions], [included files and exclusions], [covered lines / executable lines], [scoped result against 90%], [whole-project coverage] and [remaining gaps]. Attach backup restore and access-policy evidence separately.

| Test / CR | Baseline evidence | Expected | Actual / commit | Reviewer / date | Defect and retest |
|---|---|---|---|---|---|
| [case] | [link] | [condition] | [pending] | [name] | [link] |

## 5 · Task 4 — GitHub evolution

### 5.1 Repository and branch graph

[Public repository URL and signed-out visibility check]. Include source, build scripts and documentation. Capture the graph with branch labels after integration. Verify at least four active remote branches with meaningful work.

| Branch | Purpose | Evidence |
|---|---|---|
| master | Release baseline | [tag and commit] |
| develop | Integration | [merged PRs] |
| docs/change-control | Governance and report template | [remote link] |
| feat/admin-theme | Proposed CR-001 | [commit and PR] |
| feat/admin-operations | CR-002 · avatars, event approval and weekly backups | [commit and PR] |
| test/regression-coverage | CR-003 · automated tests and coverage | [commit and PR] |

### 5.2 Semantic history and peer review

| CR | Commit permalink and subject | PR / author | Reviewer comment | Follow-up diff | Approval and merge |
|---|---|---|---|---|---|
| [ID] | [link] | [link] | [thread] | [commit] | [links] |

Repeat across all three members. Explain how one review changed the implementation.

### 5.3 Conflict resolution

[Record both branch tips, conflicting file and competing changes. Attach the conflict view, explain the chosen resolution, link the resulting commit and show the regression check. Leave pending until demonstrated.]

### 5.4 Release baselines

| Tag | Local commit | Remote evidence | Verification |
|---|---|---|---|
| v1.0 | dff37981c3b249603ff5e29d39c7da84d3db22c6 | [link] | [original baseline record] |
| v2.0 | [after release] | [link] | [audit and sign-off] |

## 6 · Conclusion and submission

[Compare observed outcomes against objectives. Identify remaining limitations and cite sources.] Check the final PDF, public repository link and optional Task 2 demonstration. Remove prompts and redact private data from screenshots.
