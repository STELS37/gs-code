# esa-pds3-label-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 gate validating ASCII NASA/ESA PDS3 planetary science label headers (`PDS_VERSION_ID = PDS3` .. `END`).

## Scope

- **Byte & line framing:** accepts `LF` or `CRLF` terminated printable ASCII (`0x20..0x7E`), rejects control bytes, DEL, non-ASCII, lone/double `CR`, line lengths `> 80`, and line counts `> 32`.
- **Leading statement:** requires line 0 `PDS_VERSION_ID = PDS3` (optional spaces around `=`, exact version `PDS3`).
- **Assignments & comments:** validates `KEY = VALUE` syntax (uppercase `[A-Z0-9_:]`, no embedded spaces, non-empty key/value) and allows single-line `/* ... */` comments (rejecting unclosed comments).
- **Object nesting:** balances `OBJECT = <NAME>` / `END_OBJECT = <NAME>` using a depth-8 name-hash stack (bit-31 safe mod `2^30`), rejecting overflow, underflow, name mismatch, and unclosed objects.
- **Terminator:** requires `END` line.
- **Pure-GS S1 constraints:** strict linear `s:ints`, flat `iterate(...)` passes (zero nested `iterate`), zero recursion, zero bit-31 signed `i32` shifts, zero reserved keyword `record`, zero eager `ints_set` in nested ternaries.
- **Zero-libc static ELF64:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, reproducible deterministic build via `gs_driver_p3.elf --det-compile --geo 8192,0,0,0,0,0,0,0 --region-result`.

## Self-Test

- `44/44 PASS` under `env -i PATH=""`
- Summary tuple at `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x50445333)`
- Per-test PASS/FAIL flags at `s[7944..7987]`
