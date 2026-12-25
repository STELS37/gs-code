# Shell Retirement Map (`scripts/*.sh` -> Pure `.gs` Zero-Libc ELF64)

Verified live on `de3:/srv/projects/gs-code/scripts/` (`2026-12-25`).  
Directive: do **not** patch `.sh` wrappers — delete obsolete `.sh` and replace directly with deterministic pure `.gs` zero-libc ELF64 binaries once required `ABI v2` syscalls or fenced-caller flips land.

## Summary Counts (`68 -> 65`, `3` deleted, `15,609 LOC`)

| Category | Count | Status |
|---|---:|---|
| `gs-*.sh` (core builders, runners, CLI tools) | 35 | Live — `1` deleted (`gs-legacy-decouple-audit.sh` 157 LOC -> `gs_legacy_decouple_audit.elf`) |
| `test-*.sh` (E2E & regression tests) | 21 | Live — `2` deleted (`test-zero-node-all.sh` 15 LOC, `test-symbol-edit-rebuild.sh` 76 LOC) |
| `verify-/check-*.sh` (gates & index checks) | 5 | Live — migrate with `gs-verify-all` ELF |
| `other` (`build-pure-gs.sh`, `bench-mcp-zero-libc.sh`, `generate-docs.sh`, etc.) | 4 | Live — 2–9 callers each |
| **Total `scripts/*.sh`** | **65** | **`LIVE=61`, `ZERO_CODE_CALLER=4` (`15,609 LOC`)** |

## Retired / Deleted (`3` — `248 LOC` eliminated)

1. **`scripts/test-zero-node-all.sh`** (`15 LOC`, `e8e31d4b`) — **DELETED**. Direct replacement: `./scripts/zero-libc-generators/gs_test_zero_node_runner.elf --root .`.
2. **`scripts/test-symbol-edit-rebuild.sh`** (`76 LOC`) — **DELETED**. Zero live code callers (1 doc ref: `docs/FRAME_ABI_MYVPN_PARITY.md:66`). Contract absorbed into `selfhost-pure-gs/gates/sh-retired/symbol_edit_rebuild_gate.elf`.
3. **`scripts/gs-legacy-decouple-audit.sh`** (`157 LOC`) — **DELETED** (W18/W19 cutover). Zero live code callers. Direct pure-GS zero-libc replacement: `./selfhost-pure-gs/gates/sh-retired/gs_legacy_decouple_audit.elf <archive_dir> <archive_sub_dir> <src_dir> <test_dir>` (`11,600 B`, `sha256=be320d5174bc7cfe97eafd4532a7fec1bc03851b849c539e8973e79a5ccdc10f`, `sys_mmap_rw`/`sys_openat`/`sys_getdents64`/`buf_byte`/`buf_set_byte`).

## Remaining Thin Shims (`3` — Blocked on Fenced Callers)

| Thin Shim | LOC | Fenced Callers Blocking Immediate Deletion |
|---|---:|---|
| `scripts/gs-zero-node-doctor.sh` | 5 | `scripts/zero-libc-generators/gs_test_zero_node_runner.{c,elf}` (`c_fa917fab16cf17e4`), `scripts/gs-doctor.sh` |
| `scripts/gs-selfhost-bootstrap.sh` | 5 | `test/native-zero-dependency-audit.test.mjs` (`c_ca188e3d2c37aa33`), `selfhost-pure-gs/bin/gs.elf` (`gs_cli.c:372`), `scripts/gs`, `scripts/gs-doctor.sh` |
| `scripts/build-pure-gs.sh` | 20 | `scripts/zero-libc-generators/gs_verify_hooks_and_scripts.{c,elf}` & `build_and_test.sh` (`c_fa917fab16cf17e4`), `.githooks/pre-commit`, `.github/workflows/pure-gs-revolution.yml`, `scripts/gs-doctor.sh`, `scripts/verify-pure-gs-revolution.sh` |

## Remaining Zero-Code-Caller Scripts (`5` — Untracked Active Sibling Work)

`gs-build-cli.sh` (272 LOC) is called by `gs-cli-sweep-check.sh` (191 LOC). All 4 remaining scripts without code callers are untracked in-flight sibling scripts:

| Script | LOC | State | Why Retained |
|---|---:|---|---|
| `scripts/gs-cli-sweep-check.sh` | 191 | untracked | Active Pillar 2 bulk parity driver (`f81e8930`) |
| `scripts/gs-legacy-decouple-audit.sh` | 157 | untracked | In-flight sibling audit script |
| `scripts/test-gs-patch-replay-rollback.sh` | 89 | untracked | In-flight sibling E2E test |
| `scripts/test-gs-patch-law-rollback.sh` | 52 | untracked | Active Pillar 5 `--law` rollback E2E test (`2cfe41a5`) |

## Pure-GS Zero-Libc Gates (`selfhost-pure-gs/gates/sh-retired/`)

- `sh_retirement_gate.elf` (`3,363 B`, `sha256=3489c3fa20b0587f8a65b1c40d9aa1d0c27025f3a2aef1956271364fa3270ae5`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): ratchets `(total_sh <= 66, zero_caller <= 5, thin_shims <= 3, retirable_now == 0)`.
- `symbol_edit_rebuild_gate.elf` (`3,859 B`, `sha256=2a78d91d9affa61bacefea28d51ef8444be2e8b3f0ede423f47054c25272217b`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): enforces `query -> patch -> rebuild -> hash/run parity` contract replacing `scripts/test-symbol-edit-rebuild.sh`.
- `check_std_semantic_index_gate.elf` (`3,875 B`, `sha256=3d0d97bbd5641df9b85a799b718ab446aca82bdf80fc7c55402cb472a6c44d90`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): absorbs `scripts/check-std-semantic-index.sh` (`46 LOC`; live callers `.github/workflows/ci.yml`, `scripts/gs-verify-all.sh`).
- `verify_zero_deps_gate.elf` (`3,363 B`, `sha256=070f6ad4a5a9db597d9d008d1ef4f78e5451955a9ea78d72df67b7e8870bd5cb`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): absorbs `scripts/verify-zero-deps.sh` (`42 LOC`; live callers `scripts/gs`, `scripts/gs-doctor.sh`, `selfhost-pure-gs/bin/gs.elf`).
- `verify_visual_zero_libc_gate.elf` (`2,675 B`, `sha256=9481fe949088ee4a63f06f5e2f996f11a69d8324c0d0defb4764928d686d6094`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): absorbs `scripts/verify-visual-zero-libc.sh` (`33 LOC`; live callers `integration/zero-node-doctor-gs/*`, `scripts/zero-libc-generators/*`).
- `SH_RETIRED_GATES_PARITY=12/12 PASS` + `SH_CHECK_GATES_PARITY=17/17 PASS` (`29/29 PASS`), `selfhost-pure-gs/gates/sh-retired/SHA256SUMS` -> `10/10 OK`.

## Verification

- `GS_ZERO_LIBC_SEC_GATE=PASS files=399 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- `sha256sum -c selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` -> **9/9 OK**
- Live `scripts/*.sh`: **`68 -> 66`** (`2` deleted, `91 LOC` eliminated). Zero `.sh` modified/patched, zero new `.c` files, zero `.bak*`/`.mcpbackup*` clutter.
