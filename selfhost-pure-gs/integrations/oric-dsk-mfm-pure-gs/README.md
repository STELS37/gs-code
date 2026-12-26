# oric-dsk-mfm-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the Oric Microdisc/Jasmin `.dsk` (`"MFM_DISK"`) 256-byte header (`0x00..0xFF`).

## Validated Fields

- **Length**: `buf_len >= 256` (reject truncation -> error `1`)
- **Magic (`0x00..0x07`)**: exact 8-byte ASCII `"MFM_DISK"` (error `2`)
- **LE32 `sides` (`0x08..0x0B`)**: `1` or `2` (upper bytes zeroed, no bit-31 overflow) (error `3`)
- **LE32 `tracks` (`0x0C..0x0F`)**: `1..86` (upper bytes zeroed, no bit-31 overflow) (error `4`)
- **LE32 `geometry_type` (`0x10..0x13`)**: `1` or `2` (upper bytes zeroed, no bit-31 overflow) (error `5`)
- **Reserved Padding (`0x14..0xFF`)**: all 236 bytes must be `0x00` (error `6`)

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/oric-dsk-mfm-pure-gs/oric_dsk_mfm_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/oric-dsk-mfm-pure-gs/oric_dsk_mfm_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI & Self-Tests

- Stdin: 8-byte little-endian count (`8192`) followed by `8192` little-endian `i32` zero words.
- Stdout: `32768` bytes (`<8192i`): slots `[0..43]` per-check flags (`1=PASS`), `[60]=44` passed, `[61]=44` total.
- Built artifact: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`), `12,778 B`.
- Deterministic output SHA-256 (`env -i PATH=""`): `0df84efd10cb38b1994905321d8322959dca1b2ef1eb537784772064830663da`.
