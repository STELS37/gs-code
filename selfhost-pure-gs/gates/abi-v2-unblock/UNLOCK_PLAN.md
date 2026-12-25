# ABI v2 Unblocking Plan (`--cli --sys-fs-dir --sys-crypto`, `FLAGS=0xD00`)

Owner handoff for `c_6ff90519f70f2ff8` (`src/selfhost/*.gs` + `selfhost-pure-gs/runtime/`) and `c_2f029f56c44e4df2` (`scripts/*.sh` retirement). Zero `.c` files and zero `.sh` edits are introduced by this gate.

## 1. What Is Already Live (Verified 2026-12-25)
- `selfhost-pure-gs/runtime/gs_launcher_p2.c:310-321,430-431` parses and forwards `--cli` (`256`), `--wide-rpc` (`512`), `--sys-fs-dir` (`1024`), `--sys-crypto` (`2048`), and enforces `if (sys_fs_dir && !(effect_mask & (16 | 32))) die("ERR -205...", 51);`.
- `selfhost-pure-gs/runtime/gs_driver_p3.c:2926-2929,3160-3166` mirrors the exact same flag forwarding and `-205` fail-closed check.
- `selfhost-pure-gs/runtime/gs_rt_fs.s` (`gs_rt_fs.o`, `1,936 B`) already exports:
  `gs_sys_openat`, `gs_sys_openat_ro_nofollow`, `gs_sys_openat_safe_create`, `gs_sys_read`, `gs_sys_read_all`, `gs_sys_write`, `gs_sys_write_all`, `gs_sys_close`, `gs_sys_fstat`, `gs_sys_lstat`, `gs_sys_rename`, `gs_sys_unlink`, `gs_sys_mkdir`, `gs_sys_fsync`, `gs_sys_getdents64`, `gs_sys_pread64`, `gs_sys_lseek`, `gs_sys_ftruncate`, `gs_sys_faccessat`.
- `selfhost-pure-gs/runtime/gs_rt_crypto.s` already exports:
  `gs_sha256`, `gs_hex_encode`, `gs_hex_decode`, `gs_b64_encode`, `gs_b64_decode`, `gs_ct_eq`, `gs_hmac_sha256`.

## 2. Exact Minimal Delta Remaining in S5 (`src/selfhost/record-elf-linker.gs`)
Current S1–S5 ELF footprint: `383,739 B` (`S5=147,359 B`), `9,477 B` headroom under target.
`s5_flags` arrives at `s5_in + 40`, but S5 currently consumes only bits `0..7` (Frame ABI v1 + seccomp BPF bits `3..7`). To activate `FLAGS=0xD00` end-to-end inside S5 within the `9,477 B` budget:

1. **Bit `8` (`0x100`, `--cli`) — ~600 B emitter delta:**
   - Replace the fixed stdin Frame ABI v1 `_start` prologue with an `rsp`-based `argc`/`argv`/`envp` stack scan writing bounded descriptors (`MAX_ARGC=64`, `MAX_ARGV_BYTES=4096`, `MAX_ENV=32`, `MAX_ENV_BYTES=2048`, allowlist `PATH`/`LANG`/`TZ`/`GS_*`, fail closed `-207` on overflow).
2. **Bit `9` (`0x200`, `--wide-rpc`) — ~700 B emitter delta:**
   - Emit bounded `65,536 B` LE `u64`/`u128` frame codec on `fd=0`/`fd=1` (`payload_len <= 65520`, fail closed `-208` on overflow/truncation).
3. **Bit `10` (`0x400`, `--sys-fs-dir`) — ~1,936 B runtime blob + ~120 B BPF delta:**
   - Link existing pre-assembled `gs_rt_fs.o` text slice and add `SYS_getdents64 (nr=217)` to the `fs_ro` (`bit 4`) BPF allowlist only when `(s5_flags & 1024) != 0`. Retain mandatory `O_NOFOLLOW` (`0400000` / `0x20000`) and fail closed `-209`.
4. **Bit `11` (`0x800`, `--sys-crypto`) — ~2.5 KiB trimmed stub delta:**
   - Link `gs_sha256` + `gs_hex_encode` from `gs_rt_crypto.s` (`effect=0`, zero extra syscalls) with bounds guard (`len <= 16777216`, `dst_cap >= 2*len`, fail closed `-203`).

*Estimated total S5 growth: **~5.9 KiB** — fits cleanly inside the **`9,477 B`** headroom with ~3.5 KiB margin.*

## 3. Blocked Repos & Target Flag Profiles
| Repo / Tree | Remaining Files | Required `FLAGS` | `effect_mask` | Notes |
| --- | ---: | --- | ---: | --- |
| `CloudBrowser` | `15 .c` | `0x700` (`--cli --wide-rpc --sys-fs-dir`) | `48` (`fs_ro\|fs_rw`) | Needs `argv` + `openat(O_NOFOLLOW)` + `getdents64` |
| `onec-slt-print-api-v2` | `3 .c` | `0xD00` (`--cli --sys-fs-dir --sys-crypto`) | `48` (`fs_ro\|fs_rw`) | File spool + digest |
| `vasya-engineering` | `4 .c` | `0x500` (`--cli --sys-fs-dir`) | `16` (`fs_ro`) | `gs-standalone` CLIs |
| `clone-manager` | `5 .c` | `0xD00` (`--cli --sys-fs-dir --sys-crypto`) | `48` (`fs_ro\|fs_rw`) | 5 `gs-standalone` CLIs (3 NDK `.c` stay native) |
| `globalsystem-mail-de3-mx2` | `3 .c` | `0xD00` (`--cli --sys-fs-dir --sys-crypto`) | `48` (`fs_ro\|fs_rw`) | Maildir fs + crypto |
| `globalsystem-ai-cloud` | `50 .c` | `0xF00` (`--cli --wide-rpc --sys-fs-dir --sys-crypto`) | `48` (`fs_ro\|fs_rw`) | Full ABI v2 stack |
| `integration/{slteshka,agentic-arena,native-app}/` | `6 .c` | `0xD00` (`--cli --sys-fs-dir --sys-crypto`) | `16` (`fs_ro`) | Gate/CLI parity |
| `mcp_webagents` | `256 .py` | `0xF00` (`--cli --wide-rpc --sys-fs-dir --sys-crypto`) | `48` (`fs_ro\|fs_rw`) | Phased pure-GS replacement |

## 4. Incremental Build Fix (Without Patching `.sh`)
`inc_content_key.elf` (in this directory) provides the pure-GS content-addressed fast-cache key helper replacing the buggy path-only `_fast_key` logic in `scripts/gs-incremental-build.sh:343-356` (commit `2f584947`). It folds `toolchain + entry + dep_count + all --dep content digests + flags`, eliminating stale `.fast` HITs when a dependency changes content at the same path.
