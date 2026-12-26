# sms-gg-rom-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **Sega Master System / Game Gear (`.sms`/`.gg`)** 16-byte `"TMR SEGA"` ROM headers.

## Enforced Checks
- Offset allowlist: `0` (standalone 16-byte slice) or standard ROM offsets `0x1FF0`, `0x3FF0`, `0x7FF0` with `offset + 16 <= buf_len`
- Magic: exact 8-byte ASCII `"TMR SEGA"`
- Product code: 5 BCD nibbles (bytes `12..13` and high nibble of byte `14`) each `<= 9`; version nibble extracted from low nibble of byte `14`
- Region code: high nibble of byte `15` in `3..7` (SMS/GG Japan/Export/Intl)
- ROM size code: low nibble of byte `15` in `{0x00..0x02, 0x0A..0x0F}`

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (14 positive, 30 negative), summary magic `0x544d5231` (`"TMR1"`)
