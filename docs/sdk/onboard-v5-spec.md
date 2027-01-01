# GS Code SDK Onboarding Capsule v5 (`GSONB5`)

## Overview
`sdk-onboard.v5.bin` (`GSONB5`) is a deterministic, self-contained, zero-dependency binary onboarding capsule loaded by connecting agents and installers in a single file open (`< 0.1 ms` cold load).

## Binary Layout
- **Magic**: `GSONB5` (6 bytes) + version `u16` (`5`) + section count `u16` (`6`)
- **Directory**: 6 contiguous entries `(offset, length, crc32c)` covering the capsule body
- **Integrity Trailer**: 32-byte full-body SHA-256 digest covering `[0 .. body_len)`
- Any header, section length, CRC32C, or SHA-256 mismatch MUST fail closed (`exit 1`, empty stdout).

## Sections (6)
1. **Contract Header**: sanitized project contract, naming, and safety bounds (`fn params <= 6`, `iterate() nargs <= 6`, `DET=2/2`, zero `--no-verify`).
2. **Quick Commands & Playbooks**: canonical `connect`, `explain`, `playbook`, `task-add`, `claim-next`, `close-task`, `verify`.
3. **Beginner Safety Guide**: step-by-step workflow for adding files, docstrings, and tasks without breaking integrity hashes.
4. **Project Manifest (`project-manifest.v2`)**: mission, invariants, architecture summary, and module counts.
5. **Roadmap <-> Tasks Link Contract**: 10-column `evolution/tasks.tsv` schema linked to `evolution/atlas-roadmap.tsv`, atomic `flock`-guarded claim/lease/close lifecycle, and `NEXT_ACTION=SPAWN_INNOVATOR` when `open == 0`.
6. **Global Goals (`global_goals[]`)**: JSON array of project-level global goals rendered above roadmap and tasks.

### Canonical Goal #1
> Strictly boxed, self-contained product installable on ANY system (zero mandatory host/daemon dependencies).

## Pure-GS Verifier
`docs/sdk/build_onboard_v5.gs` is the zero-libc, deterministic (`DET=2/2`, `fn params <= 6`, `iterate() <= 6`) pure-GS verifier/reader for `GSONB5` capsules. It validates magic, version (`5`), section count (`6`), contiguous directory, per-section CRC32C, `global_goals[]` element count (`>= 1`), and full-body SHA-256 trailer without requiring Python, libc, or host daemons.

## Security & Portability
- Strictly zero internal hostnames, absolute server paths, or fleet identifiers.
- Reproducible byte-identical output across repeated builds (`DET=2/2`).

## Canonical Pure-GS Starter Template (`gs_starter_canon.gs`)

New projects onboarded via `sdk-onboard` should copy `docs/sdk/templates/gs_starter_canon.gs` as the default pure-GS zero-libc starter. It includes:

- `///` doc comments and explicit `effect(...)` annotations on every function (`PRECHECK_OK rules=9`).
- Scoped `sys_openat`/`sys_read`/`sys_close` helper (`gsst_with_ro_fd`) guaranteeing `FD_DELTA=0`.
- Canonical strict CLI dispatch (`-h`, `--help`, `--selftest` -> exit `0`; no-arg, extra arg, unknown flag -> exit `2`, trailing LF).

Verify any copy or derivative template before commit with:

- `gs-autofix --dry-run <file.gs>` (expected: `changes=0 warnings=0`, `RC=0`).
- `gs-check <file.gs>` (expected: `GS_CHECK PASS`, `DET=2/2`, strict W^X, `FD_DELTA=0`, `RC=0`).

## Live Atlas & Native Fastpath Loop

- Boot context: `/usr/local/bin/gs-atlas boot` (read-only).
- Open roadmap items: `/usr/local/bin/gs-atlas roadmap --open`.
- Fast compile & verify: `/usr/local/bin/gs-o32-auto <file.gs> <out.elf>` (native O32 fastpath with warm cache hit, `DET=2/2`, strict W^X).
- `sdk-onboard connect --state-dir <dir>` emits `starter/gs_starter_canon.gs` (`0644`) automatically when absent.
