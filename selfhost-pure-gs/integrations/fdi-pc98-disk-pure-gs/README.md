# fdi-pc98-disk-pure-gs

Deterministic Pure-GS zero-libc ELF64 validator for NEC PC-98 Anex86 `.fdi` 4096-byte floppy disk image headers.

## Validated Format Constraints (Core 32 B LE + Bounds)
- `0..3`: LE32 `reserved == 0`.
- `4..7`: LE32 `fdd_type` in `{0x10, 0x30, 0x50, 0x70, 0x90, 0xB0}` (bit-31 clear).
- `8..11`: LE32 `header_size >= 4096`, multiple of 512, bit-31 clear.
- `12..15`: LE32 `fdd_size > 0`, bit-31 clear, matches `sectors * surfaces * cylinders * sector_size`.
- `16..19`: LE32 `sector_size` in `{128, 256, 512, 1024, 2048}` (bit-31 clear).
- `20..23`: LE32 `sectors` in `1..36`; `24..27`: `surfaces` in `1..2`; `28..31`: `cylinders` in `1..90`.
- Overflow-safe bounds: `buf_len >= 4096`, `header_size <= buf_len`, `fdd_size <= buf_len - header_size`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/fdi-pc98-disk-pure-gs/fdi_pc98_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fdi-pc98-disk-pure-gs/fdi_pc98_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 0x46444901)`.
