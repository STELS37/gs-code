# po-apple2-prodos-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Apple II ProDOS `.po` 512-byte Volume Directory Header blocks (block 2).

## Validation Rules
- `buf_len >= 512`
- `0x00..0x01`: LE16 `prev_block == 0`
- `0x02..0x03`: LE16 `next_block == 0` or `3 <= next_block < total_blocks`
- `0x04`: `storage_type` (high nibble) `== 0xF`
- `0x04`: `name_len` (low nibble) in `1..15`
- `0x05..0x04+name_len`: printable uppercase ASCII (`A..Z`), digits (`0..9`), or dot (`.`)
- `0x23`: `entry_length == 0x27` (39)
- `0x24`: `entries_per_block == 0x0D` (13)
- `0x25..0x26`: LE16 `file_count <= 51`
- `0x27..0x28`: LE16 `bit_map_pointer >= 6` and `< total_blocks`
- `0x29..0x2A`: LE16 `total_blocks` in `280..65535`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/po-apple2-prodos-pure-gs/po_apple2_prodos_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/po-apple2-prodos-pure-gs/po_apple2_prodos_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `po_apple2_prodos_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `po_apple2_prodos_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
