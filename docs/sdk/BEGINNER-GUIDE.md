# GS SDK Beginner Guide (Product Contract)

This guide covers initializing and working inside a self-contained GS SDK project with zero external daemon dependencies.

## 1. Global Goals (`global_goals[]`)

Every project declares an ordered `global_goals[]` contract inside its onboarding capsule:

- **Goal #1**: Strictly boxed product installable on ANY system — zero host-specific paths, zero external daemon requirements, deterministic offline builds, and clean uninstall/isolation.
- **Goal #2+**: Project-specific capabilities added on top of Goal #1 without breaking portability.

## 2. Project-Local State

- By default, `gs-atlas` reads and writes project-local state under `.gs-cache/` and `evolution/`.
- To redirect state storage at runtime without modifying source files, set `GS_STATE_DIR` to an absolute directory path.

## 3. Linked 10-Column Starter Templates

Initialize an empty project with the two clean, linked 10-column templates in `docs/sdk/templates/`:

- `atlas-roadmap.template.tsv` -> `evolution/atlas-roadmap.tsv`
  (`# id`, `status`, `target_path`, `gate`, `title`, `metric_target`, `evidence_sha`, `verify_ref`, `depends_on`, `owner_lock`)
- `tasks.template.tsv` -> `evolution/tasks.tsv`
  (`# id`, `status`, `roadmap_id`, `target_path`, `gate`, `title`, `evidence_sha`, `verify_ref`, `depends_on`, `owner_lock`)

Each task row links to a roadmap row via `tasks.roadmap_id -> roadmap.id`.

## 4. Atomic Claim, Lease, and Close Loop

1. **Claim atomically**: CAS `owner_lock` from `'-'` to `'<agent_id>@<now>+<ttl_s>'` and set `status=IN_PROGRESS`. Never double-claim an active lease.
2. **Renew lease**: Extend `owner_lock` before expiry (`default_ttl_s=900`). Stale leases (`now > expire_epoch`) are reclaimed back to `OPEN` with `owner_lock='-'`.
3. **Verify & close (or release)**: Keep functions concise (`fn params <= 6`, `iterate() nargs <= 6`), run `gs-atlas sync` and `gs-atlas check` (`GS_ATLAS=PASS`), then close with evidence — or revert to `OPEN`/`BLOCKED` and clear `owner_lock='-'` on failure.
4. **Empty queue**: When `OPEN == 0`, trigger `spawn_innovator` to propose new bounded `OPEN` rows linked to `roadmap_id` (never silently self-close).

## 5. Onboarding Capsule Integrity (`GSONB4`)

- Verify `sdk-onboard.v4.bin` before starting work (`GSONB4`, 5 sections: `goals`, `roadmap`, `architecture`, `functions`, `error_recovery`).
- Any header or SHA-256 tampering fails closed (`E_CAPSULE_BAD_HDR` or `E_CAPSULE_SHA256_MISMATCH`).
