# pvr-powervr-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **PowerVR PVR v3 texture container** headers.

## Enforced Checks
- Framing: `buf_len >= 52`, exact LE32 `version == 0x03525650` (`"PVR\x03"`)
- Flags & color: `flags` in `{0x00, 0x02}` (pre-multiplied alpha), `colour_space` in `{0, 1}`, `channel_type` in `0..11`
- Geometry anti-bomb: `height`/`width` in `[1, 16384]`, `depth` in `[1, 256]`, `num_surfaces` in `[1, 64]`, `num_faces` in `{1, 6}`, `mip_map_count` in `[1, 15]`
- Metadata bounds: zero upper-word overflow / bit-31 guard, `52 + meta_data_size <= buf_len`

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (11 positive, 33 negative), summary magic `0x50565233` (`"PVR3"`)
