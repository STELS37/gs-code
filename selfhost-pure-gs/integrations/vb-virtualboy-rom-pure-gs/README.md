# vb-virtualboy-rom-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **Nintendo Virtual Boy** (`.vb`) 32-byte ROM header (at footer offset `-0x220` i.e. `buf_len - 544` in a `>= 544`-byte ROM image, or standalone 32-byte slice).

## Checks enforced
- Buffer framing: accepts standalone 32-byte header (`hdr_off = 0`) or `>= 544`-byte ROM (`hdr_off = buf_len - 544`); rejects truncation (`< 32` or `32 < len < 544`).
- 20-byte game title (`0x00..0x13`): printable ASCII (`0x20..0x7E`), space-padded, requiring at least 1 non-space character.
- 5 reserved bytes (`0x14..0x18`): all must be `0x00`.
- 2-byte maker code (`0x19..0x1A`): uppercase ASCII alphanumeric (`'0'..'9'`, `'A'..'Z'`).
- 4-byte game ID (`0x1B..0x1E`): uppercase ASCII alphanumeric (`'0'..'9'`, `'A'..'Z'`).
- 1-byte ROM version (`0x1F`): extracted unsigned (`0..255`).

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vb-virtualboy-rom-pure-gs/vb_virtualboy_rom_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vb-virtualboy-rom-pure-gs/vb_virtualboy_rom_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs a 32,768-byte little-endian `s:ints` region with `<8i` summary at word index `7936` and 44 per-check pass/fail flags at word indices `7944..7987`.
