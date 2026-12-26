# ngp-flash-save-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Neo Geo Pocket / NGP `.ngf` flash save container headers and block tables.

## Specification
- Container header (`0x00..0x07`):
  - LE16 `magic == 0x0053`
  - LE16 `block_count` in `1..64`
  - LE32 `file_len` (`8 + block_count * 8 <= file_len <= buf_len`, `b3 == 0` / no bit-31 overflow)
- Block table (flat `iterate`, no nested `iterate`): `block_count` × 8-byte entries:
  - LE32 `flash_addr` in `0x000000..0x1FFFFF` or `0x200000..0x3FFFFF` (`b3 == 0`, `<= 0x3FFFFF`)
  - LE32 `data_len >= 1` (`b3 == 0`, cumulative sum fits within `file_len - (8 + block_count * 8)`)

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  ngp_flash_save_pure_gs_gate.gs \
  ngp_flash_save_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`20` valid, `24` fail-closed negative).
- `op!=99`: validates raw `.ngf` bytes at word offset `64` with `buf_len` at word `1`.
- Output: `[0]=MAGIC (1313293873 / "NGF1")`, `[1]=OK`, `[2]=ERR`, `[3]=VAL (block_count / pass)`, `[4]=TOTAL`.
