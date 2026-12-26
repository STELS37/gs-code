# nhd-pc98-hdd-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for NEC PC-98 T98-Next `.nhd` 512-byte hard disk image headers (`0x000..0x1FF`).

## Validation Rules
- `buf_len >= 512`
- `0x000..0x00E`: exact 15-byte signature `"T98HDDIMAGE.R0\x00"`
- `0x010..0x10F`: `comment` (printable ASCII `32..126` or NUL)
- `0x110..0x113`: LE32 `header_size` (`>= 512`, `<= buf_len`, no bit-31 overflow)
- `0x114..0x117`: LE32 `cylinders` (`1..65535`, no bit-31 overflow)
- `0x118..0x119`: LE16 `surfaces` (`1..255`)
- `0x11A..0x11B`: LE16 `sectors` (`1..255`)
- `0x11C..0x11D`: LE16 `sector_size` in `{256, 512, 1024}`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nhd-pc98-hdd-pure-gs/nhd_pc98_hdd_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nhd-pc98-hdd-pure-gs/nhd_pc98_hdd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `nhd_pc98_hdd_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `nhd_pc98_hdd_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
