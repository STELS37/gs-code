# `selfhost-pure-gs/` C Closure & Syscall+SHA-256 Architecture Audit

Snapshot date: `2026-12-25` (post-`eb0a68bd`, `origin/main` = `809` `.c` repo-wide / `48` `.c` in `selfhost-pure-gs/` before this closure).

## Summary

- **Runtime selftest `.c` files: `0` remaining** (`test_gs_rt_p4.c` & `test_gs_rt_p6.c` replaced & deleted here, completing `p4..p19`).
- **Reusable Pure-GS Syscall + SHA-256 Verification Layer:**
  - `selfhost-pure-gs/src/gs_syscall_sha256_verify.gs` → `selfhost-pure-gs/bin/gs_syscall_sha256_verify.elf` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
  - `selfhost-pure-gs/bin/gs-verify-sha256.sh` composes `gs_sha256.elf -c --quiet` (`O_NOFOLLOW=0400000 | O_CLOEXEC=02000000`) with the pure-GS policy kernel without touching `src/selfhost/sha256.gs`.
- **`selfhost-pure-gs/` `.c` count after this commit:** `46` (`-2` directly here: `test_gs_rt_p4.c`, `test_gs_rt_p6.c`).

## Complete Classification of Remaining 46 `.c` Files in `selfhost-pure-gs/`

### 1. Pinned Bootstrap & Compiler Driver (`runtime/`, 3 files)
Cannot be removed until pure-GS gains arbitrary-length byte-stream/fd syscall ABI (`openat`/`read`/`write`/`mmap`/`fork`/`execve`/`wait4`) directly in codegen:
- `runtime/gs_launcher_p2.c` (`467` LOC) — S1–S5 bootstrap launcher.
- `runtime/gs_driver_p3.c` (`3,705` LOC) — deterministic compiler driver (`--det-compile`, `--verify-stack`, `--fixed-point`).
- `runtime/gs_doctor.c` (`214` LOC) — standalone repo health/JSON CLI.

### 2. Core Syscall/SHA-256 CLI Utilities (`src/`, 6 files)
Pinned until pure-GS codegen emits streaming byte/fd syscalls (`O_NOFOLLOW=0400000`):
- `src/gs_sha256.c` (`279` LOC) — FIPS 180-4 streaming SHA-256 + `-c --quiet` (`gs_sha256.elf`, reused by `bin/gs-verify-sha256.sh` and `scripts/gs-land.sh`).
- `src/gs_cli.c` (`405` LOC), `src/gs_core_util.c` (`312` LOC), `src/gs_fs_ops.c` (`268` LOC), `src/gs_detect_scalars.c` (`267` LOC), `src/gs_mktemp.c` (`143` LOC).

### 3. Gate Orchestrators & Policy Cores (`gates/`, 22 files; `subsystems/gate/`, 1 file)
All share `gates/gs_gate_common.h` (`openat(O_NOFOLLOW=0400000)` + `read` + `sha256` + `execve`/`wait4`):
- Master/suite orchestrators (10 remaining; `src-core-gs/gs_src_core_suite_gate.c` & `evolution-engine-gs/gs_evo_interface_gate.c` replaced by pure-GS `.gs` -> zero-libc `.elf` + `bin/gs-verify-sha256.sh` in `GS-PILLAR1-CLOSE-SELFHOST-GATES-AND-SRC-C`): `all-trees/gs_all_trees_master_gate.c`, `bundles-110/bundles_110_suite_gate.c`, `integration-legacy-js/integration_legacy_js_audit_gate.c`, `legacy-convergence/legacy_convergence_master_gate.c`, `master-suites-gate/gs_master_suites_gate.c`, `native-app-host-suite/native_app_host_suite_gate.c`, `scripts-generators/scripts_generators_master_gate.c`, `subsystems-gate/subsystems_suite_gate.c`, `test-suites/test_suites_master_gate.c`, `subsystems/gate/subsystems_master_gate.c`.
- Capability/seccomp & host policy cores (6): `capability-runtime/{gs_cap_effect_gate,gs_cap_seccomp_launch,gs_cap_seccomp_plan}.c`, `native-app-browser/browser_host_policy_core.c`, `native-app-chromium/chromium_host_policy_core.c`, `native-app-desktop/desktop_host_policy_core.c`.
- Tool/kernel engines (5): `native-authoring-kernel-v2/{gs_native_authoring_core,gs_native_wp_repair_core}.c`, `parity-3775/parity_3775_runner.c`, `symbol-store/{gs_symbol_patch_core,gs_symbol_query_core}.c`.

**Minimal Closure Requirement for Class 1–3:** Lift pure-GS compiler ABI to support (a) byte-slice/arena buffers with `openat`/`read`/`write`/`close`/`lstat`/`fork`/`execve`/`wait4`, and (b) streaming FIPS 180-4 SHA-256 over arbitrary-size files. Once present, `gs_gate_common.h` + `gs_sha256.c` collapse into a single pure-GS module, unblocking all 23 gate orchestrators + 6 CLI utilities in one sweep.

### 4. Sibling-Owned (`src-clusters/`, 14 files)
Owned by sibling `c_e1cfd53cb433cfe4` (untouched here):
`adapters-ts-unified`, `compiler-codegen`, `cutover-verifier`, `doc-generator`, `docs-bridge-zero-libc`, `gs_src_clusters_gate.c`, `lang-proof-records`, `migration-elf-scanner`, `native-zero-cli`, `raster-png-decode`, `runtime-io-journal`, `snapshot-fragment-zero-libc`, `tensor-visual`, `zero-dep-mcp-client`.
