# SDK Onboarding Capsule v4 Specification (`GSONB4`)

`sdk-onboard.v4.bin` is a deterministic, single-file, zero-leak onboarding capsule for newly initialized GS SDK projects.

## Format Summary

- **Magic / Format**: `GSONB4`
- **Version**: `4`
- **Sections**: `5` (`goals`, `roadmap`, `architecture`, `functions`, `error_recovery`)
- **Starter Payload Sizes**: `700, 8725, 330, 1607, 1949` bytes
- **Determinism**: Repeated builds from identical inputs produce identical SHA-256 digests (`DET=2/2`).
- **Cold Open Target**: Under `0.5 ms` in a clean environment (`OPENS=1`).

## Canonical `global_goals[]` Multi-Goal Section

Projects declare an ordered `global_goals[]` array in section 1 (`goals`). Every downstream task and roadmap item must trace back to an active goal:

1. **Goal #1 (Primary Product Contract)**: Ship a strictly boxed, self-contained product installable on ANY system with zero host-specific paths, zero external daemon requirements, and clean deterministic builds.
2. **Goal #2+ (Project Extensions)**: Domain-specific milestones scoped strictly within the project repository and verified by reproducible local checks.

## Section Contract

1. **`goals`**: Project-scoped `global_goals[]` contract (Goal #1 = strictly boxed product installable on ANY system) with zero host-specific paths.
2. **`roadmap`**: Canonical 10-column roadmap schema (`# id`, `status`, `target_path`, `gate`, `title`, `metric_target`, `evidence_sha`, `verify_ref`, `depends_on`, `owner_lock`).
3. **`architecture`**: High-level pure-GS layout and `.gs-cache/*` project-local state contract (`GS_STATE_DIR` runtime override supported).
4. **`functions`**: Entry points and runtime invariants (`fn params <= 6`, `iterate() nargs <= 6`).
5. **`error_recovery`**: Linked `roadmap <-> tasks` contract:
   - **`link_key`**: `id` (`tasks.roadmap_id -> roadmap.id`)
   - **`tasks_schema`** (canonical 10-column header):
     `# id\tstatus\troadmap_id\ttarget_path\tgate\ttitle\tevidence_sha\tverify_ref\tdepends_on\towner_lock`
   - **`lifecycle`** (atomic claim/lease/close rules):
     - `claim_atomic`: CAS `owner_lock` from `'-'` to `'<agent_id>@<now>+<ttl_s>'` and set `status=IN_PROGRESS`.
     - `lease_renew`: extend `owner_lock` while active before expiry (`default_ttl_s=900`).
     - `stale_reclaim`: if `status==IN_PROGRESS` and `now > expire_epoch`, reset `owner_lock='-'` and `status=OPEN`.
     - `release_on_fail`: revert `status=OPEN` (or `BLOCKED` with `verify_ref` reason) and clear `owner_lock='-'`.
     - Reject double-claim while lease is active (`reject_double_claim_while_lease_active`).
     - Reject dangling `roadmap_id` references (`reject_dangling_roadmap_id`).
   - **`empty_queue_workflow`**: when `OPEN == 0`, trigger `spawn_innovator` to reconcile counts, discover bounded improvements, propose `OPEN` rows linked to `roadmap_id` (never silently self-close), and enqueue atomically.

## Integrity & Fail-Closed Validation

Readers MUST validate header magic/version and full payload SHA-256 before consuming any section:

- Bad header magic or version: fail closed with `E_CAPSULE_BAD_HDR` (exit code `1`).
- Payload hash mismatch: fail closed with `E_CAPSULE_SHA256_MISMATCH` (exit code `1`).
