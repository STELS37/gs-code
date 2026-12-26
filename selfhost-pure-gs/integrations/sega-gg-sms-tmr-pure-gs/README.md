# sega-gg-sms-tmr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Sega Master System / Game Gear `"TMR SEGA"` 16-byte ROM headers.

## Specification
- Header (`0x00..0x0F`, 16 bytes):
  - Exact 8-byte ASCII magic `"TMR SEGA"`
  - 2 reserved zero bytes (`0x08..0x09`)
  - LE16 `checksum` (`0x0A..0x0B`)
  - 2.5-byte BCD `product_code` (5 BCD nibbles `0..9`) + `version` nibble (`0x0C..0x0E`)
  - `region_and_size` byte (`0x0F`): high nibble `region` in `{3, 4, 5, 6, 7}`, low nibble `size_code` in `{0x0A..0x0F, 0x00..0x02}`

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  sega_gg_sms_tmr_pure_gs_gate.gs \
  sega_gg_sms_tmr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`20` valid, `24` fail-closed negative).
- `op!=99`: validates raw 16-byte `"TMR SEGA"` header at word offset `64` with `buf_len` at word `1`.
- Output: `[0]=MAGIC (1414353491 / "TMRS")`, `[1]=OK`, `[2]=ERR`, `[3]=VAL (region / pass)`, `[4]=TOTAL`.
