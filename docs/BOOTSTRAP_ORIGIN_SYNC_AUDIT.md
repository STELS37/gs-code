# Bootstrap Clean `origin/main` Reconciliation Audit

Date: 2026-12-26 (P0, `de3:/srv/projects/gs-code`)
Base audited: `origin/main @ 21050fc6d7e3ff0bdcfab6a52aae2248134025af`

## Executive Finding

1. `origin/main:src/selfhost/*.gs` compiles cleanly through a pure isolated `gen1 -> gen2 -> gen3` double-bootstrap with `origin/main:bootstrap/gs-seed.x86_64.elf` (`a6db6ed6c25750ecd6c9f2eb6ce08cc61627d6321cea5e217bfd5cae2d375251`) and achieves **`ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5`** (`gen2 == gen3` bit-exact for all 5 stages). There are **no bugs** in `origin/main:src/selfhost/*.gs`.
2. Clean clones previously failed (`FIXED-POINT MISMATCH` on S1) solely because `origin/main:bootstrap/stages/S1..S5` lagged behind `origin/main:src/selfhost/*.gs` (`82e1bc640`, `a1dca9d2d`).
3. Dirty on-disk `src/selfhost/*.gs` on `de3` are **older** than `origin/main` and must **NOT** be committed.

## Verified Clean `origin/main` `gen2` Fixed-Point (`5/5 PASS`)

| Stage | Size | SHA256 (`gen2 == gen3`) |
| --- | --- | --- |
| `native-source-inventory-builder-linux.elf` | `108,095 B` | `8b0e68309aa3fbf9f685925e713a730a46f284b7dfe80dd7d08ff06589a2aef1` |
| `native-source-inventory-resolver-linux.elf` | `49,231 B` | `8b497d88c59085a160c39773a495b17dba85694fca6844b6c407eab80092fea5` |
| `native-record-projector-linux.elf` | `106,159 B` | `f94b060901b9eef7a96c364593d648fa259868df309680a5d7092ee79d77f0a1` |
| `native-record-emitter-linux.elf` | `106,911 B` | `3130c6f249eb3d1717e84493d516c60598f99c1904d8484cfceaf7347b119bad` |
| `native-record-elf-linker-linux.elf` | `171,519 B` | `fccabf74cb0537be6f6ad7f87fa8adc52248b5ae0c861026d7c16cb6af1dda40` |

## Isolated Matrix Results (`/tmp/`, cleaned)

| Case | `src/selfhost/*.gs` | `bootstrap/gs-seed.x86_64.elf` | `bootstrap/stages/` | Result |
| --- | --- | --- | --- | --- |
| **A** (prior clean clone) | `origin/main` | `origin/main` (`a6db6ed6...`) | old `origin/main` | `RC=1` (`FIXED-POINT MISMATCH` S1) |
| **B** | `origin/main` | disk (`5c3090c2...`) | old `origin/main` | `RC=1` (`FIXED-POINT MISMATCH` S1) |
| **C** | disk (older) | disk (`5c3090c2...`) | old `origin/main` | `RC=0` (`5/5`) |
| **D** (double-bootstrap) | `origin/main` | `origin/main` (`a6db6ed6...`) | `gen2` | **`RC=0` (`ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5`)** |

## Safe Promotion Command (Owner-Approve Required)

`scripts/promote-bootstrap-stages.sh` is dry-run by default and refuses `--apply` without `--confirm-owner-window`. It updates **only** `origin/main:bootstrap/stages/S1..S5` and `bootstrap/stages/SHA256SUMS` via `flock -x .git/gs-land.lock` + isolated `GIT_INDEX_FILE`, leaving fenced `selfhost-pure-gs/gen/native-record-emitter-linux.elf` (`6d7918c6...`), `gs_driver_p3.elf`, and the dirty working tree untouched:

```sh
# 1. Dry-run verification (default, zero mutations):
scripts/promote-bootstrap-stages.sh

# 2. Owner-approved promotion into origin/main:
scripts/promote-bootstrap-stages.sh --apply --confirm-owner-window
```
