# Pillar 1 / S5 ABI Blocker for `integration/greenchat-mjs-zero-libc/` Sweep

Status: **BLOCKED cleanly on S5 `_start` prologue** (0 `.c` files deleted to keep `greenchat_mjs_suite_gate.elf` at `55/55 PASS` and `GS_ZERO_LIBC_SEC_GATE=PASS`).

## Exact Inventory (`56` `.c` files)
- **51 `C_ARGC_WRITE` batches** (`batch01`..`batch50`, `batch53`): pure integer logic + `--selftest` CLI mode using only `write` + `exit_group`. All 51 are immediately sweepable once S5 supports direct CLI entry.
- **4 `C_READ_WRITE` batches** (`batch51/gs_greenchat_mjs_crypto_stream.c`, `batch52/gs_greenchat_mjs_http_service.c`, `batch54/gs_greenchat_mjs_guard_hub.c`, `batch55/gs_greenchat_mjs_unread.c`): use `read` + `write`.
- **1 suite gate** (`gate/greenchat_mjs_suite_gate.c`): runs `execve(<elf>, ["--selftest"], ["PATH="])` across all 55 batches and verifies `exit_code == 0`, `SHA256SUMS` (`165` entries), `interp=0`, `dyn_sec=0`.

## Verified Blocker Pattern (Repro)
1. **Primary blocker — S5 `_start` unconditionally reads 16-byte `<QQ>` stdin wire header before entering user code:**
   Tested with `scripts/gs-build-cli.sh selfhost-pure-gs/gates/effect-seccomp/native_cli_e2e.gs /tmp/t_cli0.elf --regions 0 --scalars 1 --scalar-result --no-fast-launcher` (`2,558 B`, `sha256=d776a43f5169ec610e50f624bbff8d0b7311198b94cb4d353cb17ed21aef8366`, `det=true`, `zero_libc=OK`):
   - `env -i PATH="" /tmp/t_cli0.elf /etc/hostname` → **`RC_WITH_ARG=2`**
   - `printf '' | env -i PATH="" /tmp/t_cli0.elf /etc/hostname` → **`RC_EMPTY_STDIN=2`**
   - `python3 -c "import struct,sys; sys.stdout.buffer.write(struct.pack('<QQ', 1, 0))" | env -i PATH="" /tmp/t_cli0.elf /etc/hostname` → **`/eRC_WIRE_HDR=0`** (enters user code and writes `/e` to stdout).
   Because `greenchat_mjs_suite_gate.elf` (and all `execve(elf, ["--selftest"], ["PATH="])` callers) passes empty stdin and asserts `exit_code == 0`, replacing any of the 51 `C_ARGC_WRITE` `.c` files with an S5-compiled `.elf` currently fails with `rc=2`.

2. **Secondary S1 / driver note:**
   - Bare `fn test_exit(x: int) -> int = sys_exit(0);` (or `let ac = cli_argc() in sys_exit(0);`) without an `effect(...)` header fails S1 parse (`GS_ERR|E_S1_PARSE`).
   - `native_cli_e2e.gs` (`effect(openat, read, write, close, exit_group)`) compiles cleanly with `--no-fast-launcher` (5-stage chain), whereas `gs_driver_p3.elf` rejects it with `GS_ERR|E_EFFECT_VIOLATION|...|fn_cli_open_read_exit_missing_fs_ro` (dialect mismatch between raw syscall names vs `fs_ro` effect capability).

## Required One-Time Fix in `src/selfhost/` (owned by sibling `c_6ff90519f70f2ff8`)
1. Add a `--cli` `FLAGS` bit in `src/selfhost/record-elf-linker.gs` so S5 `_start` skips the 16-byte stdin `<QQ>` header read and enters the compiled GS function directly from Linux stack `argc`/`argv` (exiting with the function's `sys_exit(code)` / return value).
2. Align `gs_driver_p3.elf` effect name dialect (`fs_ro` vs `openat, read, close`) with `scripts/gs-effect-bpf.sh` (`fs_read`).

Once (1) lands, all 51 `C_ARGC_WRITE` batches in `integration/greenchat-mjs-zero-libc/` (and ~355 `C_ARGC_WRITE` files repo-wide) can be replaced directly with pure-GS `.gs` -> `.elf` binaries via `scripts/gs-build-cli.sh`.

## Baseline Verification
- `env -i PATH="" ./integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.elf --verify --root /srv/projects/gs-code/integration/greenchat-mjs-zero-libc` → `{"status":"PASS","passed":55,"total":55,"sha_entries":165,"interp":0,"dyn_sec":0}`
- `env -i PATH="" ./integration/security-audit-gate/gs_zero_libc_sec_gate.elf /srv/projects/gs-code` → `GS_ZERO_LIBC_SEC_GATE=PASS files=480 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
