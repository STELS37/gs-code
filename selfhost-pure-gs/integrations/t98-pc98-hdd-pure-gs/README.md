# t98-pc98-hdd-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for NEC PC-98 T98 `.thd` 256-byte hard disk image headers (`0x00..0xFF`) and CHS geometry.

## Validation Rules
- `buf_len >= 256`
- `0x00..0x01`: LE16 `cylinders` in `1..65535` (rejects `0`)
- `0x02..0xFF`: strict reserved zero padding check (all 254 bytes must be `0`)
- CHS geometry validation:
  - `heads` in `1..16` (standard T98 default `8`)
  - `sectors` in `1..63` (standard T98 default `33`)
  - `sector_size` in `{256, 512}`
  - Overflow-safe signed-i32 check: `cylinders <= 2147483647 / (heads * sectors * sector_size)`
- Optional full-image checks:
  - When `buf_len > 256`: `data_size == buf_len - 256`
  - When geometry verification enabled: `cylinders * heads * sectors * sector_size == data_size`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/t98-pc98-hdd-pure-gs/t98_pc98_hdd_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/t98-pc98-hdd-pure-gs/t98_pc98_hdd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `t98_pc98_hdd_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `t98_pc98_hdd_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
