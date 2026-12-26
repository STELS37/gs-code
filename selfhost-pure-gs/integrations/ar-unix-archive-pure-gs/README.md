# Unix/GNU `ar` Archive Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Unix/GNU `ar` archives (`.a` static libraries / `.deb` containers) (`ar_unix_archive_pure_gs_gate.{gs,elf}`).

## Verified Scope
- Exact 8-byte magic `"!<arch>\n"` and 60-byte ASCII headers with exact trailing `fmag` (`0x60 0x0A`).
- Strict ASCII space-padded decimal `mtime`/`uid`/`gid`/`size` (no leading spaces, signs, or non-digits) and strict octal `mode`.
- 2-byte even alignment with required `\n` pad byte when `size` is odd; rejects truncation and trailing garbage.
- Member identifier safety: printable ASCII only, rejects empty names, bare `/`, internal `/`, `\`, NUL/control bytes, internal spaces, and `..` traversal while allowing a single trailing GNU `/` terminator.
- Resource caps: member count `<= 32`, file size `<= 16 MiB` (`16777216`) with overflow-safe digit accumulation.
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, single-use `fn __l_*` helpers, no signed i32 bit-31 shifts).

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ar-unix-archive-pure-gs/ar_unix_archive_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ar-unix-archive-pure-gs/ar_unix_archive_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed under `env -i PATH=""` with 8192-word region framing (`struct.pack("<Q", 8192) + bytes(8192 * 8)` -> `32,768 B` stdout).
Checks: `44/44 PASS` (16 positive, 28 negative/fail-closed).
