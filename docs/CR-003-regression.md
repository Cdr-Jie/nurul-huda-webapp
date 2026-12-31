# CR-003 regression audit

The test branch combines the admin theme and operations branches locally. Neither release branch was changed. Review CR-001 and CR-002 first so that the test PR can be reviewed against the integrated features.

## Local verification

Revision `0e5cd2c` uses Node 22.12.0 and Vitest 4.1.12. The five test files contain 41 passing tests. The scoped run counts all 15 production TypeScript files changed from v1.0 by CR-001 and CR-002, including both server entry points. The full run counts 47 application files under src and api plus the server entry point in that total. Both use V8 and count unimported files. Declaration files, CSS, images, scripts, SQL and test code are outside the JavaScript coverage metrics.

| Metric | Required for changed files | Measured for changed files | Full application |
| --- | ---: | ---: | ---: |
| Lines | 90% | 97.83% (724/740) | 45.10% (783/1736) |
| Statements | 90% | 95.02% (783/824) | 41.47% (842/2030) |
| Functions | 90% | 95.89% (187/195) | 31.81% (189/594) |
| Branches | 80% | 83.47% (581/696) | 34.95% (581/1662) |

The original project had no configured coverage measurement. A deliberately limited run of the event API tests alone covered 40 of 740 lines (5.4%) and returned a failing exit code. The initial 36-test run passed its assertions but failed the function threshold at 89.23%. Additional UI and error-path checks brought all four metrics above target.

## Reproduce

| Command | Purpose |
| --- | --- |
| `npm test` | Run the suite once |
| `npm run test:types` | Check the tests and imported modules with TypeScript |
| `npm run test:coverage` | Enforce the four thresholds and write coverage/scoped/index.html |
| `npm run test:coverage:all` | Report overall coverage separately in coverage/all/index.html |
| `npm run test:coverage -- tests/events-api.test.ts` | Demonstrate threshold failure. Rerun the full scoped command afterwards to restore the report. |

The regression workflow runs on pull requests to develop and master, selected pushes and manual dispatch. It uploads JSON summaries only. Attach the actual workflow run link after pushing. Generated HTML stays local.

## Findings and limits

- The avatar retry test exposed a JPEG data URL prefix mismatch. Commit `bb2827a` fixes the missing storage upload. The tests check that storage failure prevents the profile update and that a retry stores the returned URL.
- Entry point tests exercise HTTP responses through Express, including rejected auth handlers. Commit `825bb7d` passes the two arguments required by Better Auth and forwards rejections to Express.
- PGlite runs both migrations against a fresh synthetic schema with an existing permissive policy. The suite checks publication, rejected requests, bureau boundaries, stale revisions and independent approval.
- The browser tests use jsdom and synthetic sessions. Storage, passkeys, account actions and external services use test doubles. Live sign-in, storage permissions and production migrations still require staging checks. The separate weekly backup workflow owns the PostgreSQL restore test.
- The largest remaining whole-project gaps are AssetManager, FinanceManager, AssetLoanManager and BiroManagement. Their coverage does not determine the CR-003 gate.
