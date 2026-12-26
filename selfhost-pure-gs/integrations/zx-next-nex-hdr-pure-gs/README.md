# zx-next-nex-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for ZX Spectrum Next `.nex` 512-byte executable snapshot headers and 16KB bank tables.

## Specification
- Header (`0x000..0x1FF`, 512 bytes):
  - Exact 4-byte ASCII magic `"Next"`
  - 4-byte ASCII version in `{"V1.1", "V1.2", "V1.3"}`
  - `ram_required` in `{0 (768K), 1 (1792K)}`
  - `num_banks_to_load` in `1..112`
  - `border_color` in `0..7`
  - 112-byte `bank_present` array (`0x12..0x81`, each byte in `{0, 1}`, flat `iterate` popcount `== num_banks_to_load`)
  - `entry_bank` (`0x82`) in `0..111`
  - Total payload size check: `512 + num_banks_to_load * 16384 <= buf_len` (no bit-31 overflow)

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  zx_next_nex_hdr_pure_gs_gate.gs \
  zx_next_nex_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`20` valid, `24` fail-closed negative).
- `op!=99`: validates raw 512-byte `.nex` header at word offset `64` with total `buf_len` at word `1`.
- Output: `[0]=MAGIC (1313167412 / "NXT4")`, `[1]=OK`, `[2]=ERR`, `[3]=VAL (num_banks / pass)`, `[4]=TOTAL`.
