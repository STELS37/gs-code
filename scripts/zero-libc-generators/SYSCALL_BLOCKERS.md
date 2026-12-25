# Syscall Blockers — `scripts/zero-libc-generators/` & `tools/gs-symbol-store/`

Audit date: 2026-12-25 (C-FREEZE active: zero new `.c` files created; zero unsafe deletions).

## Consolidation Progress

- **Initial inventory:** `260` freestanding zero-libc static ELF64 C files in `scripts/zero-libc-generators/`.
- **Commit `34fda5f5` (`GS-ZLG-260-VERIFIER-UNIFIED-PURE-GS-RUNNER`):** consolidated `236` identical 315-line `gs_verify_*.c` + `.elf` clones (**-472 files, -74,340 C LOC**) into unified `gs_verify_all_trees_master.elf --dir <root>/<rel>` + `zlg_targets.tsv` (`237/237 PASS`).
- **This commit (`GS-ZLG-REMAINING-24-C-TO-PURE-GS-CONSOLIDATION`):** found and consolidated 2 additional 315-line clones missed due to local variable naming (`gates_dir`/`gates_override` and `vs_dir`):
  - `gs_verify_gates_dir.{c,elf}` -> `selfhost-pure-gs/gates` (`8/8 PASS`, `elfChecked=4`, `zeroLibc=4`).
  - `gs_verify_visual_semantics.{c,elf}` -> `selfhost-pure-gs/visual-semantics` (`6/6 PASS`, `elfChecked=2`, `zeroLibc=2`).
  - `zlg_targets.tsv` now covers **239/239 PASS** under `env -i PATH=""`.
- **Commit `ddf467b3` (`GS-ZLG-22-BLOCKED-C-TO-PURE-GS-UNBLOCK-PHASE2`):** ported the first 2 non-`gs_sha256` Group A CLI verifiers to standalone deterministic zero-libc pure-GS ELF64 via ABI v2 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, 100% byte-for-byte JSON parity vs C, all negative fail-closed tests PASS):
  - `gs_verify_control_plane_bins.gs` -> `.elf` (`16,430 B`, deleted `.c`, `NEG=3/3 PASS`).
  - `gs_verify_gen_stack.gs` -> `.elf` (`15,757 B`, deleted `.c`, `NEG=4/4 PASS`).
- **This commit (`GS-ZLG-GROUP-C-W21-PROC-UNBLOCK-PHASE3`):** audited `W21` (`af097f06` `effect(proc)`) and all remaining 20 `.c` files. Ported the 3rd non-`gs_sha256` Group A verifier to standalone deterministic pure-GS ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, exact byte-for-byte parity vs C):
  - `gs_verify_hooks_and_scripts.gs` -> `.elf` (`27,569 B`, deleted `.c`, `-298 C LOC`, `NEG=3/3 PASS`, scans `271,820 B` across all 7 gate scripts).
- **Commit `1134832d` (`GS-ZLG-RETIRE-8-UNBLOCKED-C-FILES-PHASE4`):** retired 2 more already-unblocked Group A verifiers (dead `--sha256` only, `0` repo callers) as standalone deterministic pure-GS ABI v2 ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, exact byte-for-byte JSON parity vs C):
  - `gs_verify_release_gate.gs` -> `.elf` (`25,862 B`, deleted `.c`, `-324 C LOC`, `NEG=3/3 PASS`).
  - `gs_verify_unicode_nfc.gs` -> `.elf` (`32,765 B`, deleted `.c`, `-306 C LOC`, `NEG=4/4 PASS`, `rd_u64` exact matcher chunks keeping ELF under 64 KiB seccomp emitter window).
- **This commit (`GS-ZLG-RETIRE-REMAINING-6-UNBLOCKED-C-FILES-PHASE5`):** retired the largest remaining unblocked Group A verifier as standalone deterministic pure-GS ABI v2 ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, exact byte-for-byte JSON parity vs C) and verified live ABI v2 blockers for the other 5 candidates:
  - `gs_verify_pkg_agent_sync.gs` -> `.elf` (`47,851 B`, deleted `.c`, `-530 C LOC`, `10/10 PASS` incl. version mismatch, non-empty deps, missing bin/doc, bad schema, dynamic ELF, bad args, default cwd).
  - Empirical blocker verification: `effect(openat, getdents64, ...)` fails `GS_ERR|E_S1_PARSE` and runtime `sys_getdents64` hits `SIGSYS (-31)` under S5 ABI v2 seccomp filter (`gs_audit_all_bins.c`, `gs_verify_git_hygiene.c`, `gs_verify_apps_manifest.c`, `gs_verify_examples_manifests.c` genuinely blocked on `getdents64`). `gs_generate_docs.c` emits live `visionSha256` over `docs/VISION.md` (needs streaming FIPS 180-4 SHA-256).
- **Remaining in `scripts/zero-libc-generators/`:** **16 `.c` files** (+ **16 C-built `.elf`**) and **6 standalone pure-GS CLI `.gs` files** (+ **6 pure-GS `.elf`**) — all freestanding zero-libc (`INTERP=0 DYN_SEC=0 NEEDED=0`).

## Remaining 16 `.c` Files Breakdown (Exact Pillar 1 Blockers)

### Group A — Basic FS (5 files: ALL blocked on streaming `gs_sha256`)
- `gs_verify_all_trees_master.c` (315 LOC) — canonical unified runner for all 239 `zlg_targets.tsv` targets.
- `gs_verify_fixed_point_dirs.c` (271 LOC)
- `gs_verify_provenance.c` (286 LOC)
- `gs_verify_selfhost_src_parity.c` (291 LOC)
- `gs_generate_docs.c` (486 LOC) — emits live `visionSha256` over `docs/VISION.md`

*(5 files total in Group A; ALL `5` blocked on streaming FIPS 180-4 SHA-256 over arbitrary file lengths in ABI v2 / `gs_driver_p3.elf`.)*

### Group B — Directory Walking / Symlink Checks (8 files: `+getdents64` fails `E_S1_PARSE` / `SIGSYS -31`, `+lstat`, `gs_json`)
- `gs_audit_all_bins.c` (324 LOC, `+getdents64`)
- `gs_verify_git_hygiene.c` (337 LOC, `+getdents64`)
- `gs_verify_runtime_integrity.c` (354 LOC, `+getdents64`)
- `gs_audit_zero_deps.c` (378 LOC, `+getdents64`, `+lstat`, `json=4`)
- `gs_verify_all_sha256sums.c` (383 LOC, `+getdents64`)
- `gs_verify_zero_deps.c` (508 LOC, `+getdents64`, `+lstat`, `json=4`)
- `gs_verify_apps_manifest.c` (550 LOC, `+getdents64`)
- `gs_verify_examples_manifests.c` (605 LOC, `+getdents64`)

### Group C — Subprocess / Exec / Pipe (3 files: `W21` landed `fork`/`execve`/`wait4`/`pipe2`/`flock`, still missing `dup2`/`poll`/`chdir`/`clock_gettime` + `gs_sha256`)
- `gs_pure_compile.c` (362 LOC, blocked on `sys_dup2` nr=33 + streaming `gs_sha256`)
- `gs_verify_selfhost_smoke.c` (595 LOC, blocked on `sys_dup2` nr=33 + streaming `gs_sha256`)
- `gs_test_zero_node_runner.c` (588 LOC, blocked on `sys_dup2` nr=33, `sys_poll` nr=7, `sys_chdir` nr=80, `sys_clock_gettime` nr=228)

## Extracted Pure-GS Cores (`scripts/zero-libc-generators/pure-gs/`)

All shared pure validation and verdict logic remains verified in 6 deterministic zero-libc pure-GS kernels (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, `pure-gs/SHA256SUMS` 12/12 OK):
- `zlg_hex64_validate_kernel.gs` -> `.elf`
- `zlg_relpath_safe_kernel.gs` -> `.elf`
- `zlg_elf64_hdr_kernel.gs` -> `.elf`
- `zlg_manifest_line_kernel.gs` -> `.elf`
- `zlg_sha256_eq_kernel.gs` -> `.elf`
- `zlg_gate_verdict_kernel.gs` -> `.elf`

## Next Unlock Conditions (Pillar 1 / ABI v2)
1. Wire `W18`/`W19`/`W20` (`sys_mmap_rw`, `sys_getdents64`, `sys_mkdirat`, `sys_unlinkat`, `sys_renameat2`) + `argc`/`argv` + streaming `gs_sha256` into `selfhost-pure-gs/bin/gs_driver_p3.elf` to retire Group A (`11` files) and Group B (`8` files).
2. Add `fork`/`execve`/`pipe2`/`wait4` lowering to retire Group C (`3` files).
