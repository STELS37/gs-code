# rpa-renpy-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Ren'Py `.rpa` v3.0 archive** headers.

## Enforced Checks
- Framing: `buf_len >= 34`, exact 8-byte ASCII magic `"RPA-3.0 "`
- Index offset: 16 lowercase hex digits, upper 12 digits zero (no overflow / bit-31), `34 <= offset < buf_len`
- Delimiters: single space `0x20` at byte 24, terminating `\n` (`0x0A`) at byte 33
- XOR key: 8 lowercase hex digits at bytes `25..32`
- Optional zlib header check: detects `0x78` at `offset` (enforced when `req_zlib == 1`)

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (12 positive, 32 negative), summary magic `0x52504133` (`"RPA3"`)
