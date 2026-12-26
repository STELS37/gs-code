# snes-spc-xid6-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for SNES SPC700 Extended ID666 `xid6` chunk headers and typed sub-chunk tables.

## Specification
- Chunk header (`0x00..0x07`): 4-byte ASCII magic `"xid6"`, LE32 `chunk_size` (`>= 4`, `b3 == 0` / no bit-31 overflow, exact mode `8 + chunk_size == buf_len`).
- Flat iterative sub-chunk walk (`iterate`, no nested `iterate`, cap `<= 64` sub-chunks):
  - `id` in allowlist `0x01..0x36`
  - `type` in `{0 (inline data/length), 1 (string), 4 (integer)}`
  - LE16 `val_or_len`
  - 4-byte alignment padding enforced for `type == 1` (`padded = (len + 3) & ~3`, `len >= 1`) and `type == 4` (`len == 4`, `pos + 8`), exact consumption `pos == 8 + chunk_size`.

## Build & Verify
```sh
env -i PATH="" gs_driver_p3.elf --det-compile \
  snes_spc_xid6_pure_gs_gate.gs \
  snes_spc_xid6_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 4096,0,0,0,0,0,0,0 --region-result
```

- `op=99`: runs 44 built-in self-test vectors (`20` valid, `24` fail-closed negative).
- `op!=99`: validates raw `xid6` bytes at word offset `64` with `buf_len` at word `1`.
- Output: `[0]=MAGIC (1481196598 / "XID6")`, `[1]=OK`, `[2]=ERR`, `[3]=VAL (subchunk_count / pass)`, `[4]=TOTAL`.
