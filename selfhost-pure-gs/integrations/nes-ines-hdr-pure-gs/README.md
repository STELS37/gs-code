# iNES / NES 2.0 16-Byte ROM Header Pure-GS Guard (`nes-ines-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Nintendo iNES 1.0 and NES 2.0 16-byte ROM headers.

## Scope
- Header framing: `buf_len >= 16`, exact 4-byte magic `4E 45 53 1A` (`"NES\x1A"`), distinguishes iNES 1.0 (`(flags7 & 0x0C) == 0x00`) vs NES 2.0 (`(flags7 & 0x0C) == 0x08`), rejects archaic/invalid format bits `0x04`/`0x0C`.
- ROM geometry & anti-bomb guards: `1 <= prg_rom_16k <= 64`, `0 <= chr_rom_8k <= 64`, rejects NES 2.0 exponent-multiplier MSB `0x0F`, optional 512-byte trainer, exact size match `16 + (trainer ? 512 : 0) + prg_rom_16k * 16384 + chr_rom_8k * 8192 == buf_len`.
- Security & mapper extraction: enforces zero padding bytes `12..15` in iNES 1.0, decodes 8-bit iNES 1.0 and 12-bit NES 2.0 mapper numbers, handles `four_screen` mirroring cleanly.
- Strict linear `s:ints` discipline: zero recursion, zero nested `iterate`, zero multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword.

## Artifacts
- `nes_ines_hdr_pure_gs_gate.gs` ( lines, SHA-256: ``)
- `nes_ines_hdr_pure_gs_gate.elf` ( bytes, SHA-256: ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS`

## Verification
```sh
python3 -c 'import struct,sys; sys.stdout.buffer.write(struct.pack("<Q",8192)+bytes(8192*4))' \
  | env -i PATH="" ./nes_ines_hdr_pure_gs_gate.elf
```
- Summary word magic: `1229866323` (`0x494E4553`, `"INES"`)
- 2-run output SHA-256 parity: ``
