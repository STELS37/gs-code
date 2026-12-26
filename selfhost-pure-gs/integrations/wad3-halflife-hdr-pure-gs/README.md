# wad3-halflife-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Half-Life / GoldSrc WAD3** archive headers.

## Enforced Checks
- Framing: `buf_len >= 12`, exact 4-byte ASCII magic `"WAD3"` (`57 41 44 33`)
- Directory bounds: `num_lumps` in `[1, 64]`, `dir_offset >= 12 && dir_offset + num_lumps * 32 <= buf_len` (no bit-31 overflow)
- Lump entries (32 B each): `filepos >= 12 && filepos + disksize <= buf_len`, bit-31 guards on `filepos`/`disksize`/`size`
- Type & compression: `type` in `{0x40, 0x42, 0x43, 0x46}`, `compression` in `{0, 1}`
- Lump name (16 B): non-empty, printable ASCII (`32..126`), strict NUL-padding

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (12 positive, 32 negative), summary magic `0x57414433` (`"WAD3"`)
