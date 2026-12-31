-- Apply once after deploying the Better Auth profile editor.
begin;
revoke insert, update, delete, truncate on public."user" from public, anon, authenticated;
commit;
