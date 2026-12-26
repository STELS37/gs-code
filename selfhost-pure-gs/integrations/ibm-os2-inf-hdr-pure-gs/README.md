# IBM OS/2 IPF `.INF`/`.HLP` `"HSP"` Header Validator (Pure-GS zero-libc)

Task: `GS-CODE-PURE-GS-IBM-OS2-INF-HDR-GUARD-CLOSURE`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for IBM OS/2 Information Presentation Facility (`.INF`/`.HLP`) 107-byte `"HSP"` headers (`0x00..0x6A`).

## Files
- `ibm_os2_inf_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, flat `iterate()`, zero nested `iterate`, no bit-31 signed `i32` shifts, avoids reserved keyword `record`).
- `ibm_os2_inf_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- **Framing & magic (`0x00..0x02`)**: requires `buf_len >= 107` and exact 3-byte ASCII magic `"HSP"`.
- **Flags, hdrsize & version (`0x03..0x05`)**: allows only `0x01`/`0x10`/`0x20` flag bits, requires `107 <= hdrsize <= buf_len`, and `1 <= version <= 3`.
- **TOC & dictionary bounds (`0x06..0x15`)**: requires `ntoc >= 1`, `ndict >= 1`, bit-31 overflow checks on LE32 `tocstart`/`toclen`/`dictstart`, and overflow-safe bounds (`tocstart >= hdrsize`, `toclen <= buf_len - tocstart`, `dictstart >= hdrsize`, `ndict <= buf_len - dictstart`).
- **Title (`0x3B..0x6A`, 48 B)**: requires non-empty NUL-padded printable ASCII (`0x20..0x7E`) with zero post-NUL garbage.
- **Result ABI** (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x48535031)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: ``
