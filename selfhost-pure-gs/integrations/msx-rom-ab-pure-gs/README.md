# `msx-rom-ab-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for MSX `.rom` cartridge `"AB"` 16-byte headers (`0x00..0x0F`, mapped at `0x4000..0x400F` or `0x8000..0x800F`) and Z80 entry vector tables.

## Validated Rules
- Buffer length in `16..512`.
- Exact 2-byte signature `"AB"` (`0x41 0x42`).
- `rom_size` in allowlist `{8192, 16384, 32768, 49152, 65536, 131072, 262144, 524288, 1048576}`.
- 6 zeroed reserved bytes (`0x0A..0x0F`).
- At least one non-zero entry vector (`init`, `statement`, `device`, `text` at `0x02..0x09`, LE16).
- Every non-zero entry vector within valid Z80 cartridge ROM window (`0x0000..0x3FFF` or `0x4000..0xBFFF`, rejecting `>= 0xC000`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/msx-rom-ab-pure-gs/msx_rom_ab_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/msx-rom-ab-pure-gs/msx_rom_ab_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/msx-rom-ab-pure-gs/msx_rom_ab_pure_gs_gate.elf > out.bin
```

## Self-Test Summary
- `48/48 PASS` (`magic_tag = 0x4D535821` `"MSX!"` / `1297307681`, `all_ok = 1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Deterministic 2x build & runtime SHA-256 parity under `env -i PATH=""`.
