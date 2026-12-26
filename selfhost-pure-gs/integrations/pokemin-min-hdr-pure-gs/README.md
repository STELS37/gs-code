# pokemin-min-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the Nintendo Pokemon Mini (`.min`) `"MN"` header (32-byte slice `0x00..0x1F`, mapped at `0x2100`) and S1C88 reset/IRQ jump vectors.

## Validated Fields

- **Length**: `buf_len >= 32` (reject truncation -> error `1`)
- **Magic (`0x00..0x01`)**: exact 2-byte ASCII `"MN"` (`0x4D 0x4E`) (error `2`)
- **`game_code` (`0x02..0x05`, 4 B)**: uppercase ASCII or digit (`A-Z`, `0-9`) (error `3`)
- **`title` (`0x06..0x11`, 12 B)**: printable ASCII / space (`0x20..0x7E`) (error `4`)
- **S1C88 Vectors (`0x12..0x15` reset, `0x16..0x19` IRQ)**: opcode in `{0xF2 (CALL), 0xF3 (JP)}` and 24-bit target `< 0x200000` (error `5`)
- **`rom_size_kb` allowlist**: `{512, 1024, 2048}` (error `6`)

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pokemin-min-hdr-pure-gs/pokemin_min_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pokemin-min-hdr-pure-gs/pokemin_min_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI & Self-Tests

- Stdin: 8-byte little-endian count (`8192`) followed by `8192` little-endian `i32` zero words.
- Stdout: `32768` bytes (`<8192i`): slots `[0..43]` per-check flags (`1=PASS`), `[60]=44` passed, `[61]=44` total.
- Built artifact: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`), `13,098 B`.
- Deterministic output SHA-256 (`env -i PATH=""`): `ecd9590833a071a508888252f4545c96c930190d102176d72b8f16797945ea49`.
