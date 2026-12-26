# sinclair-zx81-p-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for the Sinclair ZX81 `.P` 116-byte system variables header (base address `0x4009`, `0x00..0x73`).

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile sinclair_zx81_p_hdr_pure_gs_gate.gs sinclair_zx81_p_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Validated Rules
- Minimum length `116` bytes (`0x00..0x73`).
- `VERSN` (`0x00`) `== 0x00`.
- Monotonic LE16 pointer chain: `0x407D <= D_FILE (0x03) < VARS (0x07) <= E_LINE (0x0B) <= STKBOT (0x11) <= STKEND (0x13)`.
- `DF_CC (0x05) >= D_FILE`.
- `E_LINE - 0x4009 <= buf_len`.
- `MODE` (offset `0x2A`) in `0x00..0x03`.

## Self-Test
Send `struct.pack("<Q4096i", 4096, 99, *([0]*4095))` on stdin under `env -i PATH=""`.
Expected output words `[0..4]`: `[1515730993, 1, 0, 44, 44]` (`44/44 PASS`: 20 valid, 24 invalid).
