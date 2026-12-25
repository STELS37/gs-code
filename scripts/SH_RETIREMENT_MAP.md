# Shell Retirement Map (`scripts/*.sh` -> Pure `.gs` Zero-Libc ELF64)

Verified live on `de3:/srv/projects/gs-code/scripts/` (`2026-12-25`).  
Directive: do **not** patch `.sh` wrappers — delete obsolete `.sh` and replace directly with deterministic pure `.gs` zero-libc ELF64 binaries once required `ABI v2` syscalls or fenced-caller flips land.

## Summary Counts (`68 -> 67`, `1` deleted, `15,842 LOC`)

| Category | Count | Status |
|---|---:|---|
| `gs-*.sh` (core builders, runners, CLI tools) | 36 | Live — blocked on `ABI v2` (`fork`/`execve`/`wait4`/`openat`/`flock`) |
| `test-*.sh` (E2E & regression tests) | 22 | Live — `1` deleted (`scripts/test-zero-node-all.sh`, 15 LOC) |
| `verify-/check-*.sh` (gates & index checks) | 5 | Live — migrate with `gs-verify-all` ELF |
| `other` (`build-pure-gs.sh`, `bench-mcp-zero-libc.sh`, `generate-docs.sh`, etc.) | 4 | Live — 2–9 callers each |
| **Total `scripts/*.sh`** | **67** | **`LIVE=61`, `ZERO_CALLER=6` (`15,842 LOC`)** |

## Retired / Deleted This Turn (`1`)

- **`scripts/test-zero-node-all.sh`** (`15 LOC`) — **DELETED**. Had **zero live code callers** (only docs + comment in `scripts/zero-libc-generators/gs_test_zero_node_runner.c:5`). Direct replacement: `./scripts/zero-libc-generators/gs_test_zero_node_runner.elf --root .`.

## Remaining Thin Shims (`3` — Blocked on Fenced Callers)

| Thin Shim | LOC | Fenced Callers Blocking Immediate Deletion |
|---|---:|---|
| `scripts/gs-zero-node-doctor.sh` | 5 | `scripts/zero-libc-generators/gs_test_zero_node_runner.{c,elf}` (`c_fa917fab16cf17e4`), `scripts/gs-doctor.sh` |
| `scripts/gs-selfhost-bootstrap.sh` | 5 | `test/native-zero-dependency-audit.test.mjs` (`c_ca188e3d2c37aa33`), `selfhost-pure-gs/bin/gs.elf` (`gs_cli.c:372`), `scripts/gs`, `scripts/gs-doctor.sh` |
| `scripts/build-pure-gs.sh` | 20 | `scripts/zero-libc-generators/gs_verify_hooks_and_scripts.{c,elf}` & `build_and_test.sh` (`c_fa917fab16cf17e4`), `.githooks/pre-commit`, `.github/workflows/pure-gs-revolution.yml`, `scripts/gs-doctor.sh`, `scripts/verify-pure-gs-revolution.sh` |

## `ZERO_CALLER=6` Audit (Retained Intentionally — Not Obsolete)

None of the 6 scripts without repo-internal callers are dead/abandoned (5 untracked active sibling scripts + 1 tracked E2E check):

| Script | LOC | State | Why Retained |
|---|---:|---|---|
| `scripts/gs-build-cli.sh` | 272 | untracked | Active Pillar 2 `--cli` builder (`f81e8930`) invoked directly by agents/devs |
| `scripts/gs-cli-sweep-check.sh` | 191 | untracked | Active Pillar 2 bulk parity driver (`f81e8930`) |
| `scripts/gs-legacy-decouple-audit.sh` | 157 | untracked | In-flight sibling audit script |
| `scripts/test-gs-patch-law-rollback.sh` | 52 | untracked | Active Pillar 5 `--law` rollback E2E test (`2cfe41a5`) |
| `scripts/test-gs-patch-replay-rollback.sh` | 89 | untracked | In-flight sibling E2E test |
| `scripts/test-symbol-edit-rebuild.sh` | 76 | tracked | Active `query->patch->run` E2E check (`a68e3f72`, 1 doc ref) |

## Pure-GS Ratchet Gate (`selfhost-pure-gs/gates/sh-retired/`)

- `selfhost-pure-gs/gates/sh-retired/sh_retirement_gate.gs` (`1,414 B`, `sha256=6a2dfe50607fc3243669286acf67605f924d1c2e9cb738d6578c53a61db17341`)
- `selfhost-pure-gs/gates/sh-retired/sh_retirement_gate.elf` (`3,363 B`, `sha256=4d48c6949c4a32d208bba90a8d3e357342ff33e577a3ffbfecabe04d685db935`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- Scalar ABI `(total_sh, zero_caller, thin_shims, retirable_now)` -> `0` (`PASS`), `11` (`total_sh` > 67 or < 0), `12` (`zero_caller` > 6 or < 0), `13` (`retirable_now != 0`), `14` (`thin_shims` > 3 or < 0), `10` (selftest fail).
- `SH_RETIREMENT_GATE_PARITY=6/6 PASS` (`(67,6,3,0)->0`, `(62,0,3,0)->0`, `(68,6,3,0)->11`, `(67,7,3,0)->12`, `(67,6,3,1)->13`, `(67,6,4,0)->14`).
- `selfhost-pure-gs/gates/sh-retired/SHA256SUMS` -> `2/2 OK`.

## Verification

- `GS_ZERO_LIBC_SEC_GATE=PASS files=399 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- `sha256sum -c selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` -> **9/9 OK**
- Live `scripts/*.sh`: **`68 -> 67`** (`1` deleted: `scripts/test-zero-node-all.sh`, `6` zero-caller active, `3` remaining thin shims blocked on fenced callers). Zero `.sh` modified/patched, zero new `.c` files, zero `.bak*`/`.mcpbackup*` clutter.
