# ti-89-ti92p-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Texas Instruments TI-89 / TI-92+ (`**TI92P*` / `**TI89**`) 86-byte file headers (`0x00..0x55`).

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile ti_89_ti92p_hdr_pure_gs_gate.gs ti_89_ti92p_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Validated Rules
- Minimum length `86` bytes (`0x00..0x55`).
- Exact 8-byte signature `"**TI92P*"` or `"**TI89**"` followed by constant `0x01, 0x00`.
- 8-byte NUL/space-padded printable ASCII `folder`, 40-byte printable ASCII/NUL `comment`, 8-byte printable ASCII/NUL `varname`.
- `LE16 num_entries` in `1..32`.
- Bit-31-safe `LE32 data_offset` in `0x52..buf_len`.
- Bit-31-safe `LE32 file_size == buf_len`.

## Self-Test
Send `struct.pack("<Q4096i", 4096, 99, *([0]*4095))` on stdin under `env -i PATH=""`.
Expected output words `[0..4]`: `[1414084665, 1, 0, 44, 44]` (`44/44 PASS`: 20 valid, 24 invalid).
