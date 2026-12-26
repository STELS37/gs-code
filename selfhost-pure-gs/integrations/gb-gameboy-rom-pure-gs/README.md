# Nintendo Game Boy (.gb/.gbc) Cartridge Header Security Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for the 80-byte Nintendo Game Boy cartridge header (`0x100..0x14F`, mapped to `0x00..0x4F`) under `selfhost-pure-gs/integrations/gb-gameboy-rom-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Header framing: `buf_len >= 80`.
- Official 48-byte Nintendo logo (`0x04..0x33`): exact byte-for-byte match.
- Title (`0x34..0x42`): printable ASCII (`32..126`) or NUL (`0`).
- CGB flag (`0x43`): strictly in `{0x00, 0x80, 0xC0}`.
- SGB flag (`0x46`): strictly in `{0x00, 0x03}`.
- Cartridge type (`0x47`): allowlist for ROM (`0x00`), MBC1 (`0x01..0x03`), MBC2 (`0x05..0x06`), MBC3 (`0x0F..0x13`), MBC5 (`0x19..0x1E`).
- ROM size (`0x48`): `0x00..0x08`; RAM size (`0x49`): `0x00..0x05`; destination code (`0x4A`): `0x00`/`0x01`.
- Header complement checksum (`0x4D`): `x = (x - byte - 1) & 0xFF` across `0x34..0x4C` must match `0x4D`.

## Gate Layout
- `gb_gameboy_rom_pure_gs_gate.gs`: 44 deterministic test vectors (14 valid DMG/CGB/SGB/MBC headers, 30 rejection vectors covering truncation, logo, title, CGB/SGB flags, cartridge type, ROM/RAM sizes, destination code, and complement checksum).
- `gb_gameboy_rom_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x47423031)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gb-gameboy-rom-pure-gs/gb_gameboy_rom_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gb-gameboy-rom-pure-gs/gb_gameboy_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
