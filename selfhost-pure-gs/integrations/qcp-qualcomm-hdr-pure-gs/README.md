# qcp-qualcomm-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Qualcomm PureVoice (`.qcp` RIFF/QLCM container)** headers.

## Enforced Checks
- Framing: `buf_len >= 12`, exact `"RIFF"` + LE32 `riff_size` (`8 + riff_size == buf_len`, zero upper-word overflow) + `"QLCM"`
- Chunk walk: printable ASCII 4CC IDs, even-byte padding (`size + (size % 2)`), chunk count cap `<= 16`, reject truncation/trailing garbage/bit-31 sizes
- `"fmt "` chunk: mandatory & unique, `size == 150`, `major_ver` in `{1, 2}`, `bytes_per_packet` in `[1, 256]`, `samples_per_block` in `[1, 1024]`, `sample_rate` in `[8000, 48000]`, `bits_per_sample` in `{8, 16}`
- `"vrat"` chunk: optional, `size == 8`
- `"data"` chunk: mandatory & unique, `size >= 1`

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (11 positive, 33 negative), summary magic `0x51435031` (`"QCP1"`)
