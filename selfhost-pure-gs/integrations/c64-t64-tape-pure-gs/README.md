# c64-t64-tape-pure-gs

Deterministic Pure-GS zero-libc static ELF64 validator for Commodore 64 `.t64` tape container 64-byte headers and 32-byte directory entry tables.

## Validated Rules
1. **Header (`0x00..0x3F`)**:
   - `buf_len` bounded (`64..16777216`, and `>= 64 + max_entries * 32`).
   - 32-byte signature starts with `"C64"` with only NUL or printable ASCII (`0x20..0x7E`).
   - LE16 `version` in `{0x0100, 0x0101}`.
   - LE16 `max_entries` in `1..256`.
   - LE16 `used_entries` in `1..max_entries`.
   - 24-byte `container_name` (NUL or printable ASCII `0x20..0x7E`).
2. **Directory entries (`used_entries` × 32 bytes at `0x40..`)**:
   - `entry_type == 1` (normal tape file).
   - LE16 `end_addr > start_addr`.
   - LE32 `file_offset` bit-31 clear, `>= 64 + max_entries * 32`, and `file_offset + (end_addr - start_addr) <= buf_len`.
   - 16-byte entry filename (NUL or printable ASCII `0x20..0x7E`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/c64-t64-tape-pure-gs/c64_t64_tape_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/c64-t64-tape-pure-gs/c64_t64_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at `s[7936..7943]`: `(all_ok, passed, total=44, first_fail_1based, det=1, zero_libc=1, ver=1, magic=0x54363401)`.
