# vgm-music-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Video Game Music (`.VGM`)
64-byte/256-byte headers, BCD version allowlist, relative EOF/GD3/loop/data offsets,
and terminating `0x66` end-of-sound-data opcode.

## Validated Rules

- `buf_len >= 64` (`0x40`).
- Exact 4-byte ASCII magic `"Vgm "` (`0x56 0x67 0x6D 0x20`) at `0x00`.
- LE32 `eof_rel` at `0x04`: bit-31 safe, `4 + eof_rel == buf_len`.
- LE32 `version` BCD at `0x08`: allowlist `{0x100, 0x101, 0x110, 0x150, 0x151, 0x160, 0x161, 0x170, 0x171}`.
- LE32 `gd3_rel` at `0x14`: `0`, or bit-31 safe with `0x14 + gd3_rel > data_start && < buf_len`.
- LE32 `total_samples` at `0x18`: bit-31 safe read (no signed `i32` shift UB).
- LE32 `loop_rel` at `0x1C`: `0`, or bit-31 safe with `0x1C + loop_rel >= 0x40 && < data_end`.
- For `version >= 0x150`, LE32 `data_rel` at `0x34`: `0` maps to `0x40`, else bit-31 safe with `0x34 + data_rel >= 0x40 && < buf_len`.
- Terminating `0x66` end-of-sound-data opcode at `gd3_abs - 1` (when GD3 present) or `buf_len - 1`.

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `vgm_music_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`)
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS`, `magic=0x56474d31` (`"VGM1"`)
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): ``

## Region Output (`s[7936..7943]`)

| Slot | Field | Value |
|---|---|---|
| 7936 | `all_ok` | `1` |
| 7937 | `passed` | `44` |
| 7938 | `total` | `44` |
| 7939 | `failed` | `0` |
| 7940 | `first_fail` | `0` |
| 7941 | `ver` | `1` |
| 7942 | `det` | `1` |
| 7943 | `magic` | `0x56474d31` |
