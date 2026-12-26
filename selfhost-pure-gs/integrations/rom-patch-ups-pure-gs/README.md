# rom-patch-ups-pure-gs

Standalone pure-GS zero-libc ELF64 validator for UPS binary patch (`"UPS1"`) headers, variable-length source/target sizes, XOR hunk streams, and 12-byte CRC32 footers.

## Format Validated
- Magic: exact 4-byte ASCII `"UPS1"` (`0x55 0x50 0x53 0x31`)
- Header VLQs: bijective UPS variable-length integers `input_size`, `output_size` with bit-31 overflow guards (max 4-byte VLQ)
- Hunk stream (single flat `iterate` state machine): `(relative_offset_vlq, xor_bytes..., 0x00)` keeping `offset <= max(input_size, output_size)`, rejecting empty or non-zero-terminated hunks
- Footer: exact 12-byte trailer (`input_crc32`, `output_crc32`, `patch_crc32`) aligned cleanly to `buf_len`

## Error Codes
- `0`: valid UPS1 patch stream
- `1`: truncated (`buf_len < 18`)
- `2`: invalid magic (not `"UPS1"`)
- `3`: byte outside `0..255`
- `4`: truncated or malformed VLQ before footer
- `5`: VLQ bit-31 overflow
- `6`: OOB hunk offset or XOR write past `max(input_size, output_size)`
- `7`: missing `0x00` hunk terminator before footer
- `8`: empty hunk (immediate `0x00` with zero XOR bytes)
- `9`: stream exceeded step cap

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rom-patch-ups-pure-gs/rom_patch_ups_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rom-patch-ups-pure-gs/rom_patch_ups_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results
- Self-tests: `44/44` PASS (14 positive, 30 negative)
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- Summary slots: `7936..7943` (`all_ok=1`, `total=44`, `ver=1`, `det=1`, `zero_libc=1`, `magic=0x55505331` / `"UPS1"`)
