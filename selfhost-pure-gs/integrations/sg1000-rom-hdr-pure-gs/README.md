# sg1000-rom-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Sega SG-1000 / SC-3000 (`.sg`) Z80 ROM size descriptors and interrupt/entry vectors.

## What It Validates
Strict linear `s:ints`, flat `iterate(...)` (no nested `iterate`, no recursion, no libc):

1. **Vector Window Truncation**: `buf_len >= 103` covering `0x0000..0x0066` (`err=1`).
2. **ROM Size Allowlist**: `rom_size` in `{8192, 16384, 24576, 32768, 49152}` (`err=2`).
3. **Blank ROM Guards**: rejects all-`0x00` (`err=3`) and all-`0xFF` (`err=4`) vector windows.
4. **Z80 Reset Vector (`0x0000`)**: allows `0xF3` (DI), `0xC3` (JP), `0x31` (LD SP), `0x00` (NOP), `0xED` (IM prefix), `0xAF` (XOR A), `0x3E` (LD A) (`err=5`).
5. **Z80 IRQ Vector (`0x0038`)**: allows valid entry/handler opcodes (`DI`, `JP`, `RET`, `ED`, `EI`, `PUSH AF`, `EX AF`, `EXX`, `NOP`, `LD SP`, `LD A`, `XOR A`, `JR`) (`err=6`).
6. **Z80 NMI Vector (`0x0066`)**: allows valid handler opcodes (`RET`, `ED`, `JP`, `DI`, `EI`, `PUSH AF`, `NOP`, `JR`, `PUSH HL`, `EXX`, `EX AF`, `LD A`, `XOR A`) (`err=7`).
7. **JP Target Bounds**: when `0x0000`, `0x0038`, or `0x0066` begins with `0xC3` (JP nn), verifies LE16 target `< rom_size` (and `buf_len >= 105` for NMI `JP`) (`err=8`, `err=10`, `err=9`).

## Build & Verification
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sg1000-rom-hdr-pure-gs/sg1000_rom_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sg1000-rom-hdr-pure-gs/sg1000_rom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF64**: `sg1000_rom_hdr_pure_gs_gate.elf` (16,314 bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`)
- **SHA-256**: `71b03578d9a57c6297e6458d3c924a52827d5d35c279407b1cb0af810eacb38e`
- **Self-tests**: `44/44 PASS` (16 positive + 28 negative vectors)
- **2-run runtime parity** (`env -i PATH=""`, stdin `<Q(8192)` + 32,768 zero bytes): `7f1bf9a8688932ed0a9511fbb45e7cae669cca57ff5e9fdf73cfecfb8e2b84b8`
