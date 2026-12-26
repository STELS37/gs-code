# psx-psf1-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PlayStation 1 `.psf`/`.minipsf` (`"PSF\x01"`) 16-byte container headers, overflow-safe section bounds, and optional trailing `[TAG]` markers.

## Header Layout (`0x00..0x0F`)
- `0x00..0x03`: exact magic `"PSF\x01"` (`0x50 0x53 0x46 0x01`)
- `0x04..0x07`: LE32 `reserved_size`
- `0x08..0x0B`: LE32 `compressed_size` (`>= 1`)
- `0x0C..0x0F`: LE32 `compressed_crc32`
- Overflow-safe bounds check via 16-bit limbs: `16 + reserved_size + compressed_size <= buf_len` with no signed `i32` bit-31 overflow
- Optional trailing `[TAG]` 5-byte marker: `0` trailing bytes allowed, `1..4` rejected as truncated, `>= 5` must begin with `"[TAG]"`

## Error Codes
- `0`: valid PSF1 header (and optional `[TAG]` marker)
- `1`: truncated header (`buf_len < 16`)
- `2`: invalid magic (not `"PSF\x01"`)
- `3`: header byte outside `0..255`
- `4`: zero `compressed_size`
- `5`: overflow or `16 + reserved_size + compressed_size > buf_len`
- `6`: truncated trailing tag marker (`1..4` bytes remaining)
- `7`: invalid trailing `[TAG]` marker

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/psx-psf1-hdr-pure-gs/psx_psf1_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/psx-psf1-hdr-pure-gs/psx_psf1_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results
- Self-tests: `44/44` PASS (14 positive, 30 negative)
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- Summary slots: `7936..7943` (`all_ok=1`, `total=44`, `ver=1`, `det=1`, `zero_libc=1`, `magic=0x50534631` / `"PSF1"`)
