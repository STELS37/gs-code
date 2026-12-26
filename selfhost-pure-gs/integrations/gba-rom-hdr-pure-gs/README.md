# Nintendo Game Boy Advance (.gba) 192-Byte ROM Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the 192-byte Nintendo Game Boy Advance (`.gba`) ROM header (`0x00..0xBF`) including exact 8-bit header complement checksum verification.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 192`, ARM unconditional branch entry (`byte[0x03] == 0xEA`).
- Nintendo logo signature:
  - First 16 bytes (`0x04..0x13`): `24 FF AE 51 69 9A A2 21 3D 84 82 0A 84 E4 09 AD`.
  - Last 8 bytes (`0x98..0x9F`): `38 0A AC 72 21 D4 F8 07`.
- Metadata & fixed fields:
  - 12-byte game title (`0xA0..0xAB`): uppercase ASCII `A-Z`, `0-9`, space, or NUL.
  - 4-byte game code (`0xAC..0xAF`) & 2-byte maker code (`0xB0..0xB1`): uppercase alphanumeric `A-Z`/`0-9`.
  - Fixed value `0x96` at `0xB2`, main unit code `0x00` at `0xB3`, reserved zeros at `0xB5..0xBB`.
- Complement checksum (`0xBD`): `(-(sum(bytes[0xA0..0xBC]) + 0x19)) & 0xFF == byte[0xBD]`.

## Artifacts
- `gba_rom_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/entry/logo/title + 14 title/codes/fixed/unit + 14 reserved/checksum/edge cases).
- `gba_rom_hdr_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x47424131)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gba-rom-hdr-pure-gs/gba_rom_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gba-rom-hdr-pure-gs/gba_rom_hdr_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/gba-rom-hdr-pure-gs && sha256sum -c SHA256SUMS)
```
