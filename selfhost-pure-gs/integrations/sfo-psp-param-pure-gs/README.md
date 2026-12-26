# sfo-psp-param-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security validator for PlayStation PSP/PS3 `PARAM.SFO` 20-byte headers and 16-byte index entry tables.

## Validation Rules
- **Header (`0x00..0x13`)**:
  - `buf_len >= 20`
  - Exact 4-byte magic: `00 50 53 46` (`"\0PSF"`)
  - LE32 `version`: `0x00000101` or `0x00000100`
  - LE32 `tables_entries`: `1..64`
  - LE32 `key_table_start`: `>= 20 + tables_entries * 16` and `<= data_table_start`
  - LE32 `data_table_start`: `<= buf_len`
  - Rejects bit-31 signed `i32` overflow (`byte[3] >= 128`) on all LE32 header fields
- **Index Entries (`20 + i * 16`, flat `iterate(..., 64, ...)`)**:
  - LE16 `key_offset < data_table_start - key_table_start`
  - LE16 `data_fmt` in `{0x0004, 0x0204, 0x0404}`
  - LE32 `data_len`, `data_max_len`, `data_offset`: no bit-31 overflow (`byte[3] < 128`)
  - `data_len <= data_max_len`
  - Overflow-safe bounds check: `data_offset <= buf_len - data_table_start` and `data_max_len <= (buf_len - data_table_start) - data_offset`

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sfo-psp-param-pure-gs/sfo_psp_param_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sfo-psp-param-pure-gs/sfo_psp_param_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `sfo_psp_param_pure_gs_gate.gs` — Pure-GS S1 linear-`s:ints` source (44/44 self-test vectors)
- `sfo_psp_param_pure_gs_gate.elf` — static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — SHA-256 verification manifest
