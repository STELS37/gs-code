# grp-build-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Ken Silverman Build Engine Archive (`.grp`)** headers.

## Enforced Checks
- Framing: `buf_len >= 16`, exact 12-byte ASCII magic `"KenSilverman"`
- Directory bounds: `file_count` in `[1, 64]` (upper bytes zero), `16 + file_count * 16 <= buf_len`
- Filenames (12 B): non-empty, printable ASCII (`32..126`), strict NUL-padding, reject `/`, `\`, and `..`
- Payload bounds: zero upper-word/bit-31 entry sizes, exact cumulative sum `16 + file_count * 16 + sum(size) == buf_len`

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (12 positive, 32 negative), summary magic `0x47525031` (`"GRP1"`)
