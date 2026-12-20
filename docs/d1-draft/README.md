# D1 schema proposal — OFFLINE ONLY

The owner authorized preparation of D1 in the existing Cloudflare account if absent. Cloudflare dashboard requires sign-in; access request was rejected because the existing instruction prohibits obtaining credentials. No D1 resource was created, no live data imported, and no Worker binding modified.

Read-only PostgreSQL metadata: 24 public tables, 454 columns, 93 table constraints and 62 indexes. The local schema includes those 24 tables, one identity placeholder table, translated constraints and 30 separate indexes (constraint-backed indexes not duplicated). No personal records or credentials included. This file is deliberately in docs, not a production migration directory.

Mapping: SQLite STRICT, INTEGER for numeric values (a read-only aggregate audit found zero fractional or unsafe integer values in all 21 numeric columns at the time of inspection; revalidate before import), booleans 0/1, JSON text with validation, dates/times as TEXT requiring normalized UTC formatting for timestamps. UUID creation must move into server-side application code. Any future fractional monetary/percentage fields require an explicit exact decimal representation, not truncation. Business phone defaults intentionally omitted: authorized existing settings must be explicitly preserved. Regex checks translated to SQLite length/GLOB conditions; review semantic parity. Previously NOT VALID foreign keys require orphan preflight.

identity_users preserves relationship structure only; this is NOT authentication. No password hashes, tokens, credentials or account emails copied. No RLS policies, functions, triggers, RPCs, cron jobs, payment hooks, sessions or application routes have been ported. Before cutover, implement and verify server-side role/tenant authorization, secure account activation/recovery, and transactional payment/commission invariants; compare data counts and hashes and prepare rollback. Secure auth migration and existing user experience require separate design and tests.

Local test command: python tests/d1-schema-draft.test.py. 11 synthetic SQLite 3.55.0 tests passed: table and FK integrity, role constraints, invitation lookup and ID/slug behavior, event JSON, RSVP relationship, exact rupiah, activation idempotency, reseller slug, checkout order uniqueness and amount. Actual D1 and website integration remain untested. Do not import live data or deploy without approval.

References: https://developers.cloudflare.com/d1/sql-api/sql-statements/ and https://developers.cloudflare.com/d1/sql-api/foreign-keys/
