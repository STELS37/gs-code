# snes-copier-swc-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the SNES Super Wild Card (`.swc`) 512-byte copier header (`0x00..0x1FF`).

## Validated Fields

- **Length**: `buf_len >= 512` (reject truncation -> error `1`)
- **LE16 `rom_size_8k` (`0x00..0x01`)**: must satisfy `1 <= rom_size_8k <= 1024` (8 KiB units, 8 KiB..8 MiB) (error `2`)
- **`emulation_mode` (`0x02`)**: 8-bit copier flags (multi-part, HiROM, SRAM size bits)
- **Reserved (`0x03..0x07`)**: must all be `0x00` (error `3`)
- **SWC Signature (`0x08..0x0A`)**: exact `0xAA 0xBB 0x04` (error `4`)
- **Reserved Padding (`0x0B..0x1FF`)**: all 501 bytes must be `0x00` (error `5`)

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/snes-copier-swc-pure-gs/snes_copier_swc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/snes-copier-swc-pure-gs/snes_copier_swc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI & Self-Tests

- Stdin: 8-byte little-endian count (`8192`) followed by `8192` little-endian `i32` zero words.
- Stdout: `32768` bytes (`<8192i`): slots `[0..43]` per-check flags (`1=PASS`), `[60]=44` passed, `[61]=44` total.
- Built artifact: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`), `11,578 B`.
- Deterministic output SHA-256 (`env -i PATH=""`): `3fb4dcef94d6e1277017fe461bf1ba8e01efe537637a9ff2512d81c26f521594`.
