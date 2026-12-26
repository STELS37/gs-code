# mdx-x68k-music-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Sharp X68000 MXDRV `.mdx` music headers, title terminators, PDX filenames, and voice/channel offset tables.

## Validation Rules
- Title string terminated by `0x0D 0x0A 0x1A` within `<= 256` bytes (printable ASCII and Shift-JIS safe byte allowlist)
- NUL-terminated PDX filename within `<= 64` bytes (printable ASCII only; rejects `/`, `\`, and `..` path traversal)
- Data body (`body_off = pdx_end + 1`, `data_len = buf_len - body_off`):
  - `data_len >= min_hdr` (`18` for 8-channel, `34` for 16-channel)
  - BE16 `voice_offset` in `[min_hdr, data_len)`
  - 8 or 16 BE16 channel offsets `ch_offset[i]` in `[min_hdr, data_len)`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mdx-x68k-music-pure-gs/mdx_x68k_music_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mdx-x68k-music-pure-gs/mdx_x68k_music_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `mdx_x68k_music_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `mdx_x68k_music_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
