# Bootstrap Clean `origin/main` Reconciliation Audit

Date: 2026-12-26 (P0, `de3:/srv/projects/gs-code`)
Base audited: `origin/main @ d1d8f95284c3f82a83216ef03548f99ecfc2016e` (`bootstrap/stages/SHA256SUMS` 7/7 OK)

## Executive Finding

`bootstrap/stages/SHA256SUMS` (7/7) on `origin/main` is valid, and `scripts/gs-selfhost-bootstrap.sh` enforces atlas + `SHA256SUMS` preflight cleanly. However, running `env -i PATH=/usr/bin:/bin scripts/gs-selfhost-bootstrap.sh` on a clean `git archive origin/main` fails with:

```
[gen1] built 5/5 native ELFs
[gen2] built 5/5 native ELFs
FIXED-POINT MISMATCH for native-source-inventory-builder-linux.elf
```

The divergence is caused by **`origin/main:src/selfhost/*.gs` being ahead of the pinned `bootstrap/stages/*.elf` bundle** (commits `82e1bc640` / `a1dca9d2d` changed `src/selfhost/*.gs` without matching `bootstrap/stages/` ELFs), **not** by `bootstrap/gs-seed.x86_64.elf` alone.

## Verified Seed & Stage Comparison

| Artifact | On-disk (`de3:/srv/projects/gs-code`) | `origin/main` |
| --- | --- | --- |
| `bootstrap/gs-seed.x86_64.elf` | `5c3090c2...` (`116,424 B`) | `a6db6ed6...` (`118,368 B`) |
| `bootstrap/stages/SHA256SUMS` | 7/7 OK (emitter `ae77f186...`) | 7/7 OK (emitter `0e22e5e2...`) |
| `selfhost-pure-gs/gen/native-record-emitter-linux.elf` (fenced) | `6d7918c6...` | `6d7918c6...` (in `gen/SHA256SUMS`) |

Dirty on-disk `src/selfhost/*.gs` are **older** than `origin/main` (e.g., `record-projector.gs` lacks `op==139..142` added in `82e1bc640`; `record-emitter.gs` reverts `a1dca9d2d`; `source-inventory-builder.gs` differs by 14 lines).

## Isolated Matrix Results (`/tmp/`, cleaned)

| Case | `src/selfhost/*.gs` | `bootstrap/gs-seed.x86_64.elf` | `bootstrap/stages/` | Result |
| --- | --- | --- | --- | --- |
| **A** (clean clone) | `origin/main` | `origin/main` (`a6db6ed6...`) | `origin/main` | `RC=1` (`FIXED-POINT MISMATCH` on S1) |
| **B** | `origin/main` | disk (`5c3090c2...`) | `origin/main` | `RC=1` (`FIXED-POINT MISMATCH` on S1) |
| **C** | disk (older) | disk (`5c3090c2...`) | `origin/main` | `RC=0` (`ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5`) |

## Minimal Safe Reconciliation Steps (Owner-Approved)

1. **Do NOT commit dirty on-disk `src/selfhost/*.gs`** — they revert `82e1bc640` (Phase 2.2h `net_tcp` syscalls `op==139..142`) and `a1dca9d2d` (MP-4q peephole).
2. In a clean `git archive origin/main` build directory, run a full double-bootstrap (`gen1 -> gen2`) against `origin/main:src/selfhost/*.gs` using `origin/main:bootstrap/gs-seed.x86_64.elf` (`a6db6ed6...`) until `gen1 == gen2` for all 5 stages (`S1–S5`).
3. With explicit owner approval, promote the new `gen2` `S1–S5` ELFs into `origin/main:bootstrap/stages/` and regenerate `bootstrap/stages/SHA256SUMS` (7/7), **keeping** fenced `selfhost-pure-gs/gen/native-record-emitter-linux.elf` (`6d7918c6...`) and `gs_driver_p3.elf` untouched until separately cleared.
4. Re-verify on a fresh `git archive origin/main`:
   `env -i PATH=/usr/bin:/bin scripts/gs-selfhost-bootstrap.sh` -> `ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5`.
5. Only after confirming no owner has unlanded WIP in `de3:/srv/projects/gs-code`, reset the stale dirty `src/selfhost/*.gs` and `bootstrap/` files on disk to match `origin/main`.
