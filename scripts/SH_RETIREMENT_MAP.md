# Shell Retirement Map (`scripts/*.sh` -> Pure `.gs` Zero-Libc ELF64)

Verified live on `de3:/srv/projects/gs-code/scripts/` (`2026-12-25`).  
Directive: do **not** patch `.sh` wrappers — delete obsolete `.sh` and replace directly with deterministic pure `.gs` zero-libc ELF64 binaries once required `ABI v2` syscalls land.

## Summary Counts (`68 -> 68`, `0` deleted, `15,857 LOC`)

| Category | Count | Status |
|---|---:|---|
| `gs-*.sh` (core builders, runners, CLI tools) | 36 | Live — blocked on `ABI v2` (`fork`/`execve`/`wait4`/`openat`/`flock`) |
| `test-*.sh` (E2E & regression tests) | 23 | Live — blocked on `fork`/`execve`/`wait4` test harness |
| `verify-/check-*.sh` (gates & index checks) | 5 | Live — migrate with `gs-verify-all` ELF |
| `other` (`build-pure-gs.sh`, `bench-mcp-zero-libc.sh`, `generate-docs.sh`, etc.) | 4 | Live — 2–9 callers each |
| **Total `scripts/*.sh`** | **68** | **`LIVE=62`, `ZERO_CALLER=6` (`15,857 LOC`)** |

## `ZERO_CALLER=6` Audit (Retained Intentionally — Not Obsolete)

None of the 6 scripts without repo-internal callers are dead/abandoned:

| Script | LOC | Why Retained |
|---|---:|---|
| `scripts/gs-build-cli.sh` | 272 | Active Pillar 2 `--cli` builder (`f81e8930`) invoked directly by agents/devs |
| `scripts/gs-cli-sweep-check.sh` | 191 | Active Pillar 2 bulk parity driver (`f81e8930`) |
| `scripts/gs-legacy-decouple-audit.sh` | 157 | Untracked/in-flight sibling audit script |
| `scripts/test-gs-patch-law-rollback.sh` | 52 | Active Pillar 5 `--law` rollback E2E test (`2cfe41a5`) |
| `scripts/test-gs-patch-replay-rollback.sh` | 89 | Untracked/in-flight sibling E2E test |
| `scripts/test-symbol-edit-rebuild.sh` | 76 | Active `query->patch->run` E2E check (`a68e3f72`, 1 doc ref) |

## Top-Fan-In Live `.sh` Surface

| Callers | LOC | Script | Primary Replacement Blocker |
|---:|---:|---|---|
| 108 | 1,972 | `scripts/gs-doctor.sh` | `fork`/`execve`/`wait4` + `openat`/`getdents64` |
| 97 | 342 | `scripts/gs-build.sh` | `fork`/`execve`/`wait4` + `openat` + `rodata` string literals |
| 72 | 350 | `scripts/gs-selfhost-compile.sh` | `fork`/`execve`/`wait4` + `openat` |
| 15 | 540 | `scripts/verify-pure-gs-revolution.sh` | `fork`/`execve`/`wait4` + `openat` |
| 12 | 1,762 | `scripts/gs-self-test.sh` | `fork`/`execve`/`wait4` + `openat` |
| 12 | 261 | `scripts/gs-run.sh` | `execve` + `envp` passthrough |
| 10 | 5 | `scripts/gs-selfhost-bootstrap.sh` | Thin shim over `gs-selfhost-compile.sh` |
| 9 | 20 | `scripts/build-pure-gs.sh` | Thin shim over `gs-selfhost-compile.sh` |
| 8 | 513 | `scripts/gs-land.sh` | `flock` + `fork`/`execve` (`git`) |
| 6 | 5 | `scripts/gs-zero-node-doctor.sh` | Thin shim over `integration/zero-node-doctor-gs/` ELF |
| 6 | 757 | `scripts/gs-incremental-build.sh` | `openat` + `fstat` + `fork`/`execve` |
| 5 | 42 | `scripts/verify-zero-deps.sh` | `openat` + JSON key check |

## `ABI v2` Unlock Wave to Retire Core `.sh` Runners

1. **`sys_openat` + `sys_fstat` + `sys_getdents64` + `rodata` string literals** (with `O_NOFOLLOW=0400000`): unlocks file/manifest/directory verifiers (`verify-zero-deps.sh`, `check-std-semantic-index.sh`, `gs-map.sh`, `gs-impact.sh`, `gs-law-check.sh`).
2. **`sys_fork` / `sys_vfork` + `sys_execve` + `sys_wait4` + `envp` passthrough**: unlocks `gs-build.sh`, `gs-build-cli.sh`, `gs-selfhost-compile.sh`, `gs-run.sh`, `gs-doctor.sh`, `gs-self-test.sh`, `pillar5-master-gate.sh`, and all 23 `test-*.sh` scripts.
3. **`sys_flock`**: unlocks `gs-land.sh` (direct pure-GS isolated-index landing wrapper).
4. **Immediate thin-shim deletions once callers flip to ELFs**: `gs-zero-node-doctor.sh` (`5 LOC`), `gs-selfhost-bootstrap.sh` (`5 LOC`), `build-pure-gs.sh` (`20 LOC`).

## Pure-GS Ratchet Gate (`selfhost-pure-gs/gates/sh-retired/`)

- `selfhost-pure-gs/gates/sh-retired/sh_retirement_gate.gs` (`1,320 B`, `sha256=e51823508db91620eb817d5fa16e1cf44b96afb3b7b71b46029076702cec4070`)
- `selfhost-pure-gs/gates/sh-retired/sh_retirement_gate.elf` (`3,363 B`, `sha256=b0ad27a8c33ba95cc40b27c6f0ca161b9a82cff7f721613d72ac92be325a0486`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`)
- Scalar ABI `(total_sh, zero_caller, thin_shims, retirable_now)` -> `0` (`PASS`), `11` (`total_sh` > 68 or < 0), `12` (`zero_caller` > 6 or < 0), `13` (`retirable_now != 0`), `14` (`thin_shims` > 4 or < 0), `10` (selftest fail).
- `SH_RETIREMENT_GATE_PARITY=6/6 PASS` (`(68,6,4,0)->0`, `(62,0,3,0)->0`, `(69,6,4,0)->11`, `(68,7,4,0)->12`, `(68,6,4,1)->13`, `(68,6,5,0)->14`).
- `selfhost-pure-gs/gates/sh-retired/SHA256SUMS` -> `2/2 OK`.

## Verification

- `GS_ZERO_LIBC_SEC_GATE=PASS files=399 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- `sha256sum -c selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` -> **9/9 OK**
- Re-verified `scripts/*.sh`: **`68 -> 68`** (`0` obsolete deleted, `6` zero-caller active, `4` thin shims still called). Zero `.sh` modified/patched, zero new `.c` files, zero `.bak*`/`.mcpbackup*` clutter.
