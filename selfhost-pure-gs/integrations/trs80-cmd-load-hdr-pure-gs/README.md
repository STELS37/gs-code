# TRS-80 `/CMD` Load Module Stream Validator (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-TRS80-CMD-LOAD-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for TRS-80 `/CMD` load module entry streams (`0x01` load block, `0x02` transfer address, `0x05` module header name, `0x1F` skip/comment).

## Files
- `trs80_cmd_load_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, flat `iterate()`, zero nested `iterate`, no bit-31 signed `i32` shifts, avoids reserved keyword `record`).
- `trs80_cmd_load_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- **Stream framing**: rejects empty stream, truncated entry headers, unknown entry type bytes, missing `0x01` load block, and missing `0x02` transfer address.
- **`0x05` module header**: enforces `len` in `1..64`, payload bounds, and printable ASCII (`0x20..0x7E`).
- **`0x01` load block**: interprets `len == 0` as `256`, enforces effective `len >= 2`, and verifies payload bounds.
- **`0x02` transfer address**: enforces `len == 2`, payload bounds, and terminates parsing.
- **`0x1F` skip/comment**: enforces payload bounds and skips cleanly (including `len == 0`).
- **Result ABI** (`geo=8192`, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x54525338)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: ``
