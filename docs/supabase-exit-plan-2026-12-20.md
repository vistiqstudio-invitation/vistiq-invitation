# Supabase exit assessment — 20 December 2026

Status: proposal only; no production changes, new service, credentials, DNS changes, transactions, or deletion authorized.

## Verified baseline
- Current main wrangler.jsonc uses existing Workers service and R2 media configuration; no D1 binding is declared.
- Current package and browser/server client modules still use Supabase JS/SSR for authentication and database. The earlier move was media storage, not a complete provider exit.
- Read-only database audit: pg_database_size = 38,096,019 bytes (36.33 MiB including system objects); 24 public base tables, 148 auth accounts, 78 invitations, 42 resellers. Existing public tables contain approx. 107 clients, 478 RSVP/wish entries, 89 checkout orders, 48 transactions and other business records. Inventory counts are not data exports.
- Supabase file storage has 553 objects, 1,041,925,664 known bytes. No existing Cloudflare account D1 inventory, R2 usage, Workers usage or billing has been verified; wrangler config is not evidence of account-wide absence.

## Target architecture
- Keep the existing GitHub repository, production domain, and Cloudflare Worker.
- Use existing R2 bucket for all public media, with immutable keys and verified mapping for old URLs.
- Use a D1 database (prefer reuse of an appropriate existing database; otherwise create only after owner approval). D1 uses SQLite semantics rather than Postgres.
- Replace Supabase Auth with a reviewed server-side authentication/session implementation or approved existing provider. Do not export password hashes, secrets, auth tokens, or private credentials. Preserve user IDs and roles; arrange secure password reset or approved account transition; do not silently invalidate logins. D1 is not itself an authentication provider.
- Route all database access through authenticated server-side endpoints. Explicitly reproduce RLS ownership/role rules, transaction boundaries, constraints, idempotency, indexes, public invitation visibility, webhooks, and any scheduled jobs. Never bind D1 directly to untrusted browser calls.

## Staged execution and acceptance gates
1. Inventory actual account resources and plan limits; verify D1 availability and existing R2/Workers usage. Ask owner before creating a database or changing bindings. No upgrade or transaction.
2. Build a schema mapping for 24 public tables, Postgres types, triggers/functions and RLS. Test on local SQLite with synthetic records before provisioning. Preserve invitation slugs, IDs, foreign keys, dates/time zones, JSON, amounts, and user-role relationships; identify archived backup tables separately, never silently discard them.
3. Prepare server data-access layer and reviewed auth/session strategy; unit/integration tests for owner/admin, reseller, client, public invitation, gallery/music, RSVP, checkout, transactions, affiliates, withdrawal and notification paths.
4. Separately audit every Supabase object, including references and backup paths. Copy verified needed files to R2, compare byte hashes, and test media access. Keep source files intact pending explicit approval.
5. After authorized staging access, import only necessary business data via secure approved mechanism, no sensitive credentials. Validate counts, foreign keys, samples and unique slugs, reconcile payments and balances, test permissions including cross-tenant access, confirm reversible backup. No production data copy to unapproved destinations.
6. Prepare a controlled final synchronization and rollback. Require explicit production approval to change Worker bindings, application, data source or authentication. No DNS changes needed for the proposed architecture.
7. Leave Supabase running until old invitations and existing users work on the new system and data reconciliation/rollback has passed. Separate approval to disable project or delete old assets; no deletion as part of this proposal.

## Cost guidance
- Current Supabase Free includes 500 MB database and 1 GB file storage; database-only use can be free within limits. File storage and database size are separate metrics.
- D1 Workers Free: 5 GB aggregate storage, 5 million rows read/day, 100,000 rows written/day; reaching free limits can interrupt queries. Existing R2 and Workers limits must be monitored separately. No zero-cost guarantee, in particular R2 operations and Workers plan/traffic.
- References: https://supabase.com/pricing ; https://developers.cloudflare.com/d1/platform/pricing/ ; https://developers.cloudflare.com/r2/pricing/

## Approval needed
Clarify full provider exit (database and authentication, in addition to media) versus retaining free Supabase Auth/database while removing storage use. For full exit, confirm whether a D1 database already exists; if not, request permission to create one in the existing Cloudflare account, not a new project. Do not deploy or delete without subsequent explicit approval.
