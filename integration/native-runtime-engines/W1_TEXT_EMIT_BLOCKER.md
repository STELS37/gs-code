# W1 Text-Emit Blocker Matrix — `integration/native-runtime-engines*/`

Audited: `2026-12-25` (C-FREEZE, zero fake selftest-only stubs, zero deleted working callers).
Live compiler baseline verified on `origin/main`: `1ee466a5` (`src/selfhost/source-inventory-builder.gs`, `record-projector.gs`, `record-emitter.gs`) + `10569d3a` (`selfhost-pure-gs/gates/abi-v2-live-e2e/w1_cli_{stdout,stderr}.gs`, `9/9 PASS`).

## Why None of the 15 `.c` Engines Can Be Deleted Without Breaking Parity

Live W1 `--cli` currently exposes **8** builtins (`ck=31..38`, ops `62..69`):
- `cli_argc()` (0 args, op 62)
- `cli_argv_byte(i, j)` (2 args, op 63)
- `cli_argv_ptr(i)` (1 arg, op 69)
- `sys_exit(code)` (1 arg, `effect(exit_group)`, op 64)
- `sys_close(fd)` (1 arg, `effect(close)`, op 65)
- `sys_read(fd, ptr, len)` (3 args, `effect(read)`, op 66)
- `sys_write(fd, ptr, len)` (3 args, `effect(write)`, op 67)
- `sys_openat(dirfd, ptr, flags, mode)` (4 args, `effect(openat)`, op 68)

**Exact missing W1.5 compiler primitives (in `src/selfhost/`, owned by `c_6ff90519f70f2ff8`):**
1. **No string-literal / `.rodata` pointer builtin** — cannot pass static strings (e.g. `"NR_APP_RUNTIME_SELFTEST_OK\n"`, `"SESSION_REV_OK\n"`, `"ERR_*\n"`, `"CONFLICT\n"`) to `sys_write`.
2. **No writable byte-buffer pointer / `store_u8` builtin** — cannot format integers (`put_i64`), hex digests, or composed outputs (e.g. `"start=X count=Y\n"`) into memory for `sys_write`. The only valid pointer obtainable in pure-GS `--cli` is `cli_argv_ptr(i)` (input argv echo only).

Every one of the **15** `.c` engines emits formatted text and/or decimal/hex output to `stdout`/`stderr`, and 12/15 are invoked directly as `.elf` binaries by `integration/native-runtime-dispatch/gs_nr_dispatch.c` and `integration/toolchain-fuzz-repro/gs_toolchain_fuzz_repro.c`.

## Full Per-File Status (15 `.c`, 2,078 LOC)

| Engine `.c` | LOC | Subcommands / Output | Blocker Beyond W1 (`cli_argv_*` + `sys_write`) |
|---|---:|---|---|
| `native-runtime-engines/proof_linear/gs_nr_proof_linear.c` | 140 | `PROOF_LINEAR_SELFTEST_OK=2`, `ERR_NVARS`, `ERR_TOO_MANY_EDGES`, `put_i64` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines/source_language/gs_nr_source_lang.c` | 159 | `SELFTEST_FAIL`, `ERR_LEX_CHAR`, `\|`, `put_i64` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines/machine/gs_nr_machine.c` | 153 | `put_i64`, `put_s`/`put_e`, file inspection | `rodata` + writable buf + `SYS_fstat` (nr=5) |
| `native-runtime-engines-other/algebra_poly/gs_nr_algebra_poly.c` | 136 | `poly-eval`, `diff-table`, `quad-disc`, `rec-step` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-other/collections_seq/gs_nr_collections_seq.c` | 147 | `bsearch`, `intersect`, `dedup`, `merge` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-other/compiler_rewrite/gs_nr_compiler_rewrite.c` | 103 | `fold`, `merge3`, `cost`, `CONFLICT` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-other/crypto_codec/gs_nr_crypto_codec.c` | 106 | `sha256`, `fnv64`, `hex-encode`, `hex-decode` | `rodata` + writable buf + `gs_sha256` (`--sys-crypto`) |
| `native-runtime-engines-other/graph_dataflow/gs_nr_graph_dataflow.c` | 136 | `toposort`, `reach`, `cycle=detected`, `order=` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-other/module_policy/gs_nr_module_policy.c` | 124 | `path-topo`, `semver-compat`, `admit` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-part2/app_runtime/gs_nr_app_runtime.c` | 96 | `window-size`, `demand-clip`, `check-rev` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-part2/physical/gs_nr_physical.c` | 150 | `addr-key`, `addr-bounds`, `addr-rel` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-part2/raster_visual/gs_nr_raster_visual.c` | 141 | `encode-coord`, `validate-band`, `scan-rect` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-part2/state/gs_nr_state.c` | 145 | `shape-concat`, `shape-if`, `coord-names`, `ring-step` | `rodata` string ptr + writable buf / `put_i64` |
| `native-runtime-engines-part2/storage_journal/gs_nr_storage_journal.c` | 137 | `file-name`, `valid-hash`, `publish-cas` | `rodata` + writable buf + `gs_sha256` + `SYS_fsync`/`link`/`unlink` |
| `native-runtime-engines-part2/tensor/gs_nr_tensor.c` | 205 | `encode-tag`, `bit-eq`, `ordered-scores` | `rodata` string ptr + writable buf / `put_i64` |

## Required Next Step (for `c_6ff90519f70f2ff8`)

Add minimal W1.5 text-emit support in `src/selfhost/` (no fake stubs needed):
- Writable scratch buffer + `buf_store_u8(off, byte)` + `buf_ptr()` (or `sys_write_byte(fd, byte)` + `sys_write_i64(fd, val)`).
- That single addition immediately unblocks **12/15** engines (`proof_linear`, `source_lang`, `algebra_poly`, `collections_seq`, `compiler_rewrite`, `graph_dataflow`, `module_policy`, `app_runtime`, `physical`, `raster_visual`, `state`, `tensor`) with exact byte-for-byte stdout/stderr/exit-code parity.
