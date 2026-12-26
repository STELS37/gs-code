# imd-imagedisk-pure-gs

Deterministic Pure-GS zero-libc validator for Dave Dunfield ImageDisk (`.imd`) ASCII headers and track descriptors.

## Constraints
- Static zero-libc ELF64 compiled via `gs_driver_p3.elf --det-compile` (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- Strict linear `s:ints`, flat `iterate(...)` (no nested `iterate`, no recursion), no bit-31 signed `i32` shifts.
- Zero `.sh`, `.py`, `.mjs`, or `.c` helper/test/gate files.

## Validated Format Rules
1. Exact 4-byte ASCII prefix `"IMD "` (`73 77 68 32`).
2. Header comment restricted to printable ASCII (`32..126`), CR (`13`), and LF (`10`), terminated by `0x1A` (`26`).
3. Flat iterative track descriptor walk:
   - `mode` in `0..5`
   - `cylinder` in `0..85`
   - `head` reserved bits `0x3E` must be `0` (`head & 1` side, `0x80` cylinder map, `0x40` head map)
   - `sector_count` in `0..36`
   - `sector_size_code` in `0..6` (mapping `128..8192` bytes)
   - Bounds check across sector numbering map plus optional cylinder and head maps (`sector_count` bytes each).

## Result Header (`s[7936..7943]`)
- `s[7936]`: `all_ok`
- `s[7937]`: `passed` (48)
- `s[7938]`: `total` (48)
- `s[7939]`: `first_fail_1based` (0)
- `s[7940]`: `det` (1)
- `s[7941]`: `zero_libc` (1)
- `s[7942]`: `ver` (1)
- `s[7943]`: `magic` (`0x494D4401` = `1229800449`)

Per-check flags (`1`/`0`) are written to `s[7944..7991]`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/imd-imagedisk-pure-gs/imd_imagedisk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/imd-imagedisk-pure-gs/imd_imagedisk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
