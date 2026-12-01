# Changelog

## Unreleased · Phase 04

- Add optional GitHub sign-in with Supabase Auth, preserving the editor and its in-memory files in the original tab.
- Prepare Production Run for allowlisted accounts. Add PostgreSQL workspace ownership, revocation, quota reservations, concurrency, idempotency, and cleanup. The hosted beta defaults to disabled.
- Show account status, remaining daily executions, and remote session expiry in the workspace. Keep the credential-free guest editor and the separate loopback Run.
- Resolve the Sandbox SDK's transitive Zod advisory with a scoped lockfile override.

## Phase 03.1 · Private Run

- Report server-driven provisioning, execution, and cleanup phases for private Run, plus provider-reported command duration when available.
- Limit SDK authentication to the explicit local OIDC token. Support cancellation during body ingestion and provisioning and wait for Stop acknowledgement on manual workspace closure.
- Add an opt-in browser smoke suite for all seven supported extensions, failure paths, output limits, egress, and cleanup. Public execution remains closed.

## 0.1.0-alpha

### Added

- Public Alpha landing page, share image, metadata, release guide, and GitHub Actions validation.
- Named local workspaces with empty, JavaScript, TypeScript, Python, and HTML & CSS starters.
- Session durations from 15 minutes to 8 hours, a quick extension, and a timed export window on expiry.
- Focus on desktop and mobile, resizable desktop panels, direct mobile Output, and a collapsible symbol tray.
- Functional editor preferences with a reset to defaults and support for reduced motion.
- Branded error pages and tests for onboarding, editor settings, resizing, expiry, and narrow touch layouts.

### Changed

- Bounded workspace recovery to two minutes from the original expiry deadline.
- Hardened preview style budgets, execution request ingestion, and public response headers.
- Kept remote execution experimental and limited to explicitly authorized loopback development.

## Earlier development

- Phase 01 introduced the responsive editor and browser-local demo workspace.
- Phase 02 added the file type registry, file management, previews, ZIP export, and the experimental execution provider.
