# CR-002 staging and release checklist

## Accounts and events

1. Capture current grants, row policies and a verified backup in a private location. Check for explicit column grants and inherited grants. Confirm the Better Auth connection can access all required rows and the Supabase API uses the separate anon or authenticated role.
2. Check that the existing active event set matches the public listing. Migration 003 marks every active row approved and leaves inactive rows pending. Reconcile exceptions before running it. Existing rows have no recorded submitter.
3. Deploy the API and UI together in a staging maintenance window. Run `migrations/002-account-writes.sql` and `migrations/003-event-review.sql` once, in order. The previous client depends on direct writes and will fail after these changes. Never expose the PostgreSQL connection to the browser.
4. Confirm the existing user-avatars bucket accepts new JPEG objects under avatars/<user-id>/ and serves their public URLs. Check upload size, allowed types and storage policies. Replacing or clearing a photo changes the database reference. Review unreferenced objects privately before deleting any. Event attachments also use existing public storage. Approval controls event listings and does not make uploaded files private.
5. Verify user profile edits and superadmin avatar upload, replacement, invalid files, removal, initials and pagination. Confirm other roles cannot edit accounts. Confirm an ordinary user cannot access event administration.
6. Submit an event as an admin. Confirm a different superadmin can approve or reject it. A superadmin submitter needs a second superadmin. Test an edit, stale approval, bureau boundaries and active toggle. Compare the homepage, public events page, direct API and admin calendar. Only active approved entries should appear there.
7. For rollback, pause writes and keep unapproved records out of public results. Restore a compatible application and the privately captured grants and policies together. Retain review metadata and reconcile post-backup changes before any restore.

## Weekly backup

The proposed schedule is Sunday 02:17 Malaysia time. The workflow backs up PostgreSQL's public schema, including application and Better Auth records. It excludes other schemas, roles and Storage object bytes. Keep separate recovery procedures for those. Never attach database archives to GitHub issues, Actions artifacts or reports.

1. Provision a private S3 bucket with public access blocked, encryption and a lifecycle policy. A suggested retention period is 35 days, subject to the team's decision. Limit the uploader to writing the nurul-huda/ prefix. Use separate recovery credentials for reading.
2. Restrict the GitHub environment `database-backup` to the protected default branch. Configure the following in that environment using the GitHub UI. Store a separate recovery copy of the strong, single-line encryption passphrase outside GitHub.

| Kind | Names |
| --- | --- |
| Database secrets | BACKUP_PGHOST, BACKUP_PGDATABASE, BACKUP_PGUSER, BACKUP_PGPASSWORD, BACKUP_DATABASE_CA (PEM) |
| Encryption and upload secrets | BACKUP_PASSPHRASE, BACKUP_ACCESS_KEY_ID, BACKUP_SECRET_ACCESS_KEY |
| Variables | BACKUP_PGPORT (default 5432), BACKUP_BUCKET, BACKUP_REGION |

3. Use a direct or session-mode PostgreSQL endpoint with certificate verification. Use a dedicated backup role able to read all required rows. Confirm the runner's pg_dump version is at least the server major version. Check the synthetic restore job and GitHub Actions failure notifications.
4. After review and merge to the default branch, set the **repository variable** ENABLE_WEEKLY_BACKUP to true. Dispatch manually and verify the object using the recovery account. A skipped upload job does not count as a successful backup.
5. Download a copy to a restricted recovery machine. In an isolated database with matching extensions and required roles, restore to an empty target. Have GPG prompt for the passphrase. Never use production as the test target.

~~~bash
set -o pipefail
gpg --decrypt archive.dump.gpg | pg_restore --exit-on-error --no-owner --no-acl --dbname=empty_recovery_database
~~~

6. Check row counts, representative relationships, event approval states and authentication records. Reapply and verify grants before any cutover. Record the elapsed time, archive date and result without including personal records. Disable ENABLE_WEEKLY_BACKUP to pause future uploads. Retain the last verified backup and its recovery passphrase.
