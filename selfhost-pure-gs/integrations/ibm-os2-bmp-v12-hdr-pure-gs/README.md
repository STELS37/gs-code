# ibm-os2-bmp-v12-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the **IBM OS/2 1.x `.BMP`** 14-byte `BM` file header + 12-byte `BITMAPCOREHEADER` (`0x00..0x19`, 26 bytes).

## Scope

Validates the little-endian 26-byte OS/2 1.x BMP header:

- `0x00..0x01`: magic `"BM"` (`0x42 0x4D`)
- `0x02..0x05`: LE32 `bfSize` (`>= 26 && <= buf_len`, high byte `<= 127` to avoid signed bit-31 overflow)
- `0x06..0x07`: LE16 `bfReserved1 == 0`
- `0x08..0x09`: LE16 `bfReserved2 == 0`
- `0x0A..0x0D`: LE32 `bfOffBits` (`>= 26 && < bfSize`, high byte `<= 127`)
- `0x0E..0x11`: LE32 `bcSize == 12` (exact bytes `12, 0, 0, 0`)
- `0x12..0x13`: LE16 `bcWidth` (`1..16384`)
- `0x14..0x15`: LE16 `bcHeight` (`1..16384`)
- `0x16..0x17`: LE16 `bcPlanes == 1`
- `0x18..0x19`: LE16 `bcBitCount` in `{1, 4, 8, 24}`
- Palette fit when `bcBitCount <= 8`: `26 + (1 << bcBitCount) * 3 <= bfOffBits` (`32`, `74`, or `794`)
- 4-byte-aligned pixel row size: `((bcWidth * bcBitCount + 31) / 32) * 4 * bcHeight <= bfSize - bfOffBits`

Rejects truncated buffers, bad magic, non-zero reserved fields, bad `bcSize`, out-of-range dimensions, bad `bcPlanes`, unsupported `bcBitCount`, bit-31 overflow values, palette overflow, and pixel row overflow.

## Build & Verification

Built deterministically with `gs_driver_p3.elf --det-compile`:

```text
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ibm-os2-bmp-v12-hdr-pure-gs/ibm_os2_bmp_v12_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ibm-os2-bmp-v12-hdr-pure-gs/ibm_os2_bmp_v12_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified metrics:

- Binary: `ibm_os2_bmp_v12_hdr_pure_gs_gate.elf` (10,922 B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `a201fa18ac6f515b05b15927494374ee27b53dea8e92b08a9415e169bc941678`
- Source: `ibm_os2_bmp_v12_hdr_pure_gs_gate.gs` (7,000 B, SHA-256 `6be31351edc542980347ee6c85e1ff17c7ff45f3d1c8d6ac7d1c3cae586ff2ba`)
- Self-test: `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity under `env -i PATH=""`: `35b8c234cd0b9072cd70815e7599dbf65d073265b1ecab4838f7c94d8f20f99a`

## Files

- `ibm_os2_bmp_v12_hdr_pure_gs_gate.gs`
- `ibm_os2_bmp_v12_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
