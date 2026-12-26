# dls-riff-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Microsoft Downloadable Sounds (`.dls` RIFF container)** headers.

## Enforced Checks
- Framing: `buf_len >= 12`, exact `"RIFF"` + LE32 `riff_size` (`8 + riff_size == buf_len`, zero upper-word overflow) + `"DLS "`
- Top-level chunk walk: printable ASCII 4CC IDs, even-byte padding (`size + (size % 2)`), chunk count cap `<= 16`, reject truncation/trailing garbage/bit-31 sizes
- `"colh"` chunk: mandatory & unique, `size == 4`, `cInstruments` in `[1, 256]`
- `"ptbl"` chunk: mandatory & unique, `size >= 8`, `cbSize == 8`, `cCues` in `[1, 256]`, `size == 8 + cCues * 4`
- `"LIST"` chunk: `size >= 4`, printable ASCII list type 4CC (tracks `"lins"` and `"wvpl"`)

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (10 positive, 34 negative), summary magic `0x444c5331` (`"DLS1"`)
