# crt-atari8-car-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for Atari 8-bit `.car` (`"CART"`) 16-byte cartridge headers and 32-bit additive checksums.

## Validation Rules
- `buf_len > 16`
- `0x00..0x03`: exact 4-byte ASCII magic `"CART"` (`43 41 52 54`)
- `0x04..0x07`: BE32 `cart_type` in `1..160` (rejects bit-31 overflow `byte[0] >= 128`)
- `0x08..0x0B`: BE32 `checksum` — additive sum of payload bytes mod `2^32`, verified using 16-bit high/low limbs to avoid signed `i32` bit-31 issues
- `0x0C..0x0F`: BE32 `reserved == 0`
- Standard ROM size checks: type `1` = `8192`, types `2`/`3` = `16384`, type `4` = `32768`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/crt-atari8-car-pure-gs/crt_atari8_car_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/crt-atari8-car-pure-gs/crt_atari8_car_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `crt_atari8_car_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `crt_atari8_car_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
