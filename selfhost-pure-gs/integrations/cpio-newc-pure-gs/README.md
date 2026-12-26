# SVR4 cpio newc (070701 / 070702) Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for SVR4 cpio newc / initramfs archives (`cpio_newc_pure_gs_gate.{gs,elf}`).

## Verified Scope
- Exact magic `"070701"` (newc) and `"070702"` (CRC), strict 110-byte header with 13 validated 8-char ASCII hex fields.
- Exact 4-byte zero-pad alignment after header+name and after file data; exact `"TRAILER!!!\0"` final entry (`filesize == 0`, no truncation or trailing garbage).
- `070701` requires `check == 0`; `070702` verifies byte-sum CRC against header `check`.
- Mode type allowlist: `S_IFREG` (`0x8000`) and `S_IFDIR` (`0x4000`) only; rejects `S_IFLNK`, `S_IFCHR`, `S_IFBLK`, `S_IFIFO`, `S_IFSOCK`, and `0`.
- Path traversal guard: rejects leading `/`, `\`, NUL/control bytes inside filenames, missing NUL terminator, and `..` path segments.
- Resource caps: `namesize` in `1..128`, `filesize <= 16 MB` (`16777216`), entry count `<= 32`.
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, single-use `fn __l_*` helpers, no signed i32 bit-31 shifts).

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cpio-newc-pure-gs/cpio_newc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cpio-newc-pure-gs/cpio_newc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed under `env -i PATH=""` with 8192-word region framing (`struct.pack("<Q", 8192) + bytes(8192 * 8)` -> `32,768 B` stdout).
Checks: `44/44 PASS` (16 positive, 28 negative/fail-closed).
