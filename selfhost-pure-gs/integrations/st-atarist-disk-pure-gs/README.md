# st-atarist-disk-pure-gs

Standalone deterministic Pure-GS zero-libc validator for Atari ST (`.st`) 512-byte TOS/FAT12 boot sectors (BPB fields and optional executable BE16 word-sum `0x1234` check).

## Validated Structure & Guards
- Minimum length: `buf_len >= 512`.
- `bytes_per_sector` (LE16 `0x0B..0x0C`): allowlist `{512, 1024}`.
- `sectors_per_cluster` (`0x0D`): allowlist `{1, 2, 4}`.
- `reserved_sectors` (LE16 `0x0E..0x0F`): `>= 1`.
- `num_fats` (`0x10`): allowlist `{1, 2}`.
- `root_entries` (LE16 `0x11..0x12`): `>= 16` and multiple of `16`.
- `total_sectors` (LE16 `0x13..0x14`): `180..28800`.
- `media_descriptor` (`0x15`): allowlist `{0xF0, 0xF8..0xFF}`.
- `sectors_per_fat` (LE16 `0x16..0x17`): `>= 1`.
- `sectors_per_track` (LE16 `0x18..0x19`): `1..36`.
- `num_sides` (LE16 `0x1A..0x1B`): allowlist `{1, 2}`.
- Optional executable boot-sector checksum (`check_boot_sum == 1`): 16-bit big-endian word sum over all 256 words `== 0x1234` (mod `65536`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/st-atarist-disk-pure-gs/st_atarist_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/st-atarist-disk-pure-gs/st_atarist_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test output slots: `[0..43]` per-check flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
