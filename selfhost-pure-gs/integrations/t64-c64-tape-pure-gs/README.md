# t64-c64-tape-pure-gs

Deterministic Pure-GS zero-libc ELF64 parser and security validator for Commodore 64 `.t64` tape image headers (64 bytes) and directory entry tables (32 bytes per entry).

## Validated Format Constraints
- **Header (64 B)**: ASCII signature starting with `"C64 tape image file"` or `"C64S tape image file"` (remaining bytes printable ASCII or NUL), LE16 `version` in `{0x0100, 0x0101, 0x0200}`, LE16 `max_entries` (`1..64`), LE16 `used_entries` (`1..max_entries`), unused bytes `38..39 == 0`, 24-byte printable ASCII/NUL user description, and directory fit `64 + max_entries * 32 <= buf_len`.
- **Directory entries (`used_entries` x 32 B, flat iterative walk)**: `entry_type == 1`, `c64_type`, LE16 `start_addr <= end_addr`, LE32 `file_offset >= 64 + max_entries * 32` (bit-31 clear, `<= buf_len`), payload fit `end_addr - start_addr <= buf_len - file_offset`, and 16-byte PETSCII/ASCII filename (`0x20..0x7E`, `0xA0`, or `0x00`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/t64-c64-tape-pure-gs/t64_c64_tape_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/t64-c64-tape-pure-gs/t64_c64_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 0x54363401)`.
