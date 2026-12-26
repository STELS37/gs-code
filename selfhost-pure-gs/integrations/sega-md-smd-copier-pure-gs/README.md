# sega-md-smd-copier-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Sega Mega Drive / Genesis `.smd`** Super Magic Drive 512-byte copier header (`0x00..0x1FF`) and 16KB block-count bounds.

## Scope

- Header (`512` bytes):
  - `0x00`: `num_blocks` in `1..255` (16KB = `16384`-byte blocks).
  - `0x01`: `magic_03 == 0x03`.
  - `0x02`: `split_flag` in `{0x00, 0x40}`.
  - `0x03..0x07`: 5 zeroed bytes.
  - `0x08..0x09`: exact 2-byte SMD signature `0xAA 0xBB`.
  - `0x0A`: `file_type` in `{0x06 (Genesis), 0x07 (SRAM)}`.
  - `0x0B..0x1FF`: strict zeroed padding (501 bytes).
  - Bounds: `512 + num_blocks * 16384 <= buf_len` (no bit-31 signed `i32` overflow).

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Super Magic Drive `.smd` copier header |
| `1` | Truncated header (`buf_len < 512`) |
| `2` | Invalid `num_blocks` (expected `1..255`) |
| `3` | Bad `magic_03` at `0x01` (expected `0x03`) |
| `4` | Bad `split_flag` at `0x02` (expected `0x00` or `0x40`) |
| `5` | Non-zero byte in `0x03..0x07` |
| `6` | Bad SMD signature at `0x08..0x09` (expected `0xAA 0xBB`) |
| `7` | Invalid `file_type` at `0x0A` (expected `0x06` or `0x07`) |
| `8` | Non-zero padding byte in `0x0B..0x1FF` |
| `9` | Block-count bounds exceeded (`512 + num_blocks * 16384 > buf_len`) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  sega_md_smd_copier_pure_gs_gate.gs sega_md_smd_copier_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 sega_md_smd_copier_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x534D4430` (`1397572656`).
