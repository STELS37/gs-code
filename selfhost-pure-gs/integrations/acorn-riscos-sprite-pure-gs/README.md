# acorn-riscos-sprite-pure-gs

Pure-GS static zero-libc ELF64 validator for the Acorn RISC OS Sprite Area 12-byte file header and 44-byte sprite control blocks.

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile acorn_riscos_sprite_pure_gs_gate.gs acorn_riscos_sprite_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Validated Rules
- 12-byte file header (omits 4-byte total-size word): `LE32 num_sprites` in `1..64`, `LE32 first_offset == 16`, `LE32 free_offset` in `60..buf_len+4` (all bit-31 safe).
- Flat iterative walk of sprite control blocks (44 bytes each): `LE32 next_offset >= 44` within `free_offset - 4`, 12-byte non-empty NUL-padded lowercase/alnum/`_`/`-` `name`, non-negative `width_words`/`height_rows`, `0 <= first_bit <= last_bit <= 31`, `image_offset` and `mask_offset` in `44..next_offset`, `mode_word != 0`.

## Self-Test
Send `struct.pack("<Q4096i", 4096, 99, *([0]*4095))` on stdin under `env -i PATH=""`.
Expected output words `[0..4]`: `[1381191762, 1, 0, 44, 44]` (`44/44 PASS`: 20 valid, 24 invalid).
