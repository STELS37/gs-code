# cqm-copyqm-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Sydex CopyQM `.cqm` 133-byte disk image headers (`0x00..0x84`).

## Validation Rules
- `buf_len >= 133`
- `0x00..0x02`: exact 3-byte magic `"CQ\x14"` (`43 51 14`)
- `0x03..0x04`: LE16 `sector_size` in `{128, 256, 512, 1024}`
- `0x05..0x06`: LE16 `sectors_per_cluster >= 1`
- `0x10..0x11`: LE16 `sectors_per_track` in `1..36`
- `0x12..0x13`: LE16 `num_heads` in `{1, 2}`
- `0x5B`: `total_tracks` in `1..85`
- `0x5C`: `blind` flag in `0..2`
- `0x5D`: `density` in `0..2`
- `0x6F..0x70`: LE16 `comment_len <= 4096`
- `0x84`: 8-bit additive header checksum `sum(byte[0x00..0x83]) % 256 == byte[0x84]`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cqm-copyqm-disk-pure-gs/cqm_copyqm_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cqm-copyqm-disk-pure-gs/cqm_copyqm_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `cqm_copyqm_disk_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `cqm_copyqm_disk_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
