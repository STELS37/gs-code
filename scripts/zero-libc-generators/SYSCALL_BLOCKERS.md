# Syscall Blockers — `scripts/zero-libc-generators/` & `tools/gs-symbol-store/`

Audit date: 2026-12-25 (C-FREEZE active: zero new `.c` files created; zero unsafe deletions).

## Summary

- **`scripts/zero-libc-generators/*.c`**: **260** freestanding zero-libc static ELF64 C files (`#include` count: `0`).
  - **259** `gs_verify_*.c` files (`SHA256SUMS` + `gs_sha256` + `openat`/`fstat`/`read`/`write_all` + zero-libc ELF64 phdr verifier template).
  - **1** `gs_test_zero_node_runner.c` (no SHA256; requires `openat`/exec/filesystem syscalls).
  - Template families:
    - `gs_verify_greenchat_zl_batchN.c`: 56
    - `gs_verify_greenchat_mjs_batchN.c`: 55
    - `gs_verify_native_extra_batchN.c`: 32
    - `gs_verify_native_subsys_batchN.c`: 21
    - `gs_verify_om_batchN.c`: 19
    - `gs_verify_http_zl_batchN.c`: 13
    - `gs_verify_src_adapters_phaseN.c`: 4
    - `gs_verify_http_gc_batchN.c`: 2
    - Individual `gs_verify_*.c` verifiers (incl. `gs_verify_zero_deps.c`, `gs_verify_native_checkers.c`, etc.): 57
    - Non-SHA runner (`gs_test_zero_node_runner.c`): 1
- **`tools/gs-symbol-store/*.c`**: **2** freestanding zero-libc static ELF64 C files (`tools/gs-std-dedup/` excluded as sibling-owned).
  - `symbol_store_core.c` (`37,464 B`): `openat`, `write`/`write_all`, `lstat`, `rename`, `unlink`, `fsync`, `getdents64`, `getpid`.
  - `gs_symstore_cas.c` (`79,035 B`): `openat`, `read`/`read_all`, `write_all`, `close`, `fstat`, `rename`, `unlink`, `mkdir`, `fsync`, `getdents64`.

## Why These 262 `.c` Files Remain (Pillar 1 Blockers)

All 262 `.c` files are already freestanding zero-libc (`INTERP=0 DYN_SEC=0 NEEDED=0`), but **cannot** be replaced by current pure-GS binary-region kernels (`<u64 64><64xi32>` -> `<64xi32>`) until Pillar 1 lowers:

1. Filesystem syscalls: `openat`, `read`, `write_all`, `close`, `fstat`/`lstat`, `getdents64`, `rename`, `unlink`, `mkdir`, `fsync`.
2. Process/CLI ABI: `argc`/`argv` parsing and variable-length text/JSON stdout streaming.
3. Active callers depending on existing `.elf` binaries: `package.json`, `scripts/gs-doctor.sh`, `scripts/verify-zero-deps.sh`, `integration/zero-node-hermetic-proof/`, `tools/gs-symbol-store/verify_corpus.sh`.

## Extracted Pure-GS Cores (`scripts/zero-libc-generators/pure-gs/`)

All shared pure validation and verdict logic from the 260 `scripts/zero-libc-generators/*.c` files has been extracted into 6 deterministic zero-libc pure-GS kernels (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`):

- `zlg_hex64_validate_kernel.gs` -> `.elf`: strict lowercase 64-hex SHA-256 validator.
- `zlg_relpath_safe_kernel.gs` -> `.elf`: relative path traversal (`..`, leading `/`, NUL, backslash) validator.
- `zlg_elf64_hdr_kernel.gs` -> `.elf`: ELF64 x86-64 static header & program-header (`PT_LOAD && !PT_INTERP && !PT_DYNAMIC`) validator.
- `zlg_manifest_line_kernel.gs` -> `.elf`: strict `SHA256SUMS` line format validator.
- `zlg_sha256_eq_kernel.gs` -> `.elf`: deterministic 8x`u32` (256-bit) digest comparator with mismatch bitmask.
- `zlg_gate_verdict_kernel.gs` -> `.elf`: suite verdict & exit-code policy engine.
