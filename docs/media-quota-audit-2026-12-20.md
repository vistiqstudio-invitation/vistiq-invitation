# Media and quota audit — 20 December 2026

## Read-only findings

- Existing Supabase project is active/healthy. Storage metadata: 553 objects, 1,041,925,664 known bytes (993.66 MiB; 97.04% of 1 GiB); one object has unknown size. This is an inventory measurement, not the billing dashboard's time-weighted metric.
- 78 invitation rows, 61 active. Nine inactive rows still reference public Supabase storage; no active invitation rows matched. The scan also found no remaining legacy URL in gallery, resellers, and bank_accounts. This does not prove that all objects are unreferenced: backups, theme assets, historical paths and external links must be checked.
- Current upload helper already sends image/audio to R2 and converts ordinary images to WebP. Prior migrate/verify endpoints only included active invitations and limited fields. The prior draft PR #131 was not merged.
- Actual R2 bucket/account usage and Workers requests/CPU/billing were not available to the read-only connection. No credentials were retrieved.
- Public login page and one existing Istiqlal–Maharani invitation rendered; no authenticated production upload or dashboard write was performed.

## Draft scope

- Inventory all invitation rows, including inactive and nested media, with pagination and exact Supabase project URL.
- Size-check source and destination, do not overwrite existing mismatches, restrict migration requests to same origin and owner, limit batch size. Size match is not content equality. This is not evidence for deletion; run an independent byte/hash and reference audit first.
- Keep existing media URLs and upload interfaces. Adaptive WebP down to target ~1.5 MiB where possible, 1920px longest side, keep GIF/SVG, enforce existing server payload limits (8 MiB image, 15 MiB audio).
- Advisory application-bucket guard: default 7,000,000,000 bytes, optionally configured by R2_UPLOAD_LIMIT_BYTES after review. Reject if projected capacity exceeds the threshold or list is incomplete/unavailable. This adds R2 List operations per attempt; monitor Class A. Concurrent presigns, other writers, other buckets, object classes, and monthly operations/Workers usage are not capped by this check. Signed direct PUT includes size/type and expires after five minutes; fallback remains. Real R2/CORS compatibility requires a non-production test.
- No changes to production, DNS, database, deployment config, payment or source media. New branch only. Do not merge until tests and approval are obtained.

## Test and release gates

Run `node --test tests/media-quota-audit.test.cjs` using Node with stripTypeScriptTypes support, then existing lint, recovery tests and full OpenNext Cloudflare build using the repository dependencies. Local isolated tests use mocks only; not an integration test.

Review R2 Standard/account usage and Workers requests/CPU from owner-provided dashboard screenshots (no credentials). Then preview smoke-test owner/admin, reseller and client: login, images, album, logo, music, error handling and edit/preview of old invitations. Confirm draft branch does not deploy to production. Explicit owner approval required before production merge/deploy.

Separate cleanup gate: inventory exact object keys and references across all tables, theme assets and backup paths; verify destination byte hashes and public reads, produce candidate list and recovery plan. No deletion or database replacement without separate approval. Do not execute the existing cleanup endpoint on the strength of these tests.
