# dim-x68k-disk-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Sharp X68000 (`.dim`) 256-byte floppy disk image headers and 170-byte track-presence bitmaps.

## Validated Structure & Guards
- `check_full_size` mode: allowlist `{0, 1}` (`0` = header-only, `1` = verify `buf_len >= 256 + present_tracks * track_bytes`).
- Minimum length: `buf_len >= 256`.
- `media_byte` (`0x00`): allowlist `{0, 1, 2, 3, 9, 17}` (2HD=8192 B, 2HS=9216 B, 2HC=7680 B, 2HDE=9216 B, 2HQ=9216 B, N88=6656 B per track).
- Track-presence bitmap (`0x01..0xAA`, 170 bytes): every entry in `{0, 1}`, and at least one track present (`present_tracks >= 1`).
- Signature (`0xAB..0xB7`): exact 13-byte ASCII `"DIFC HEADER  "`.
- Reserved bytes (`0xB8..0xBB`): must all be `0x00`.
- Optional full-image size guard (`check_full_size == 1`): `buf_len >= 256 + present_tracks * track_bytes`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dim-x68k-disk-pure-gs/dim_x68k_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dim-x68k-disk-pure-gs/dim_x68k_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test output slots: `[0..43]` per-check flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
