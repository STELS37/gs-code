# mega-duck-md-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Mega Duck / Cougar Boy `.bin` SM83 32-byte cartridge headers (`0x00..0x1F`, mapped at `0x0000`).

## Format Validated
- Header bounds: `buf_len >= 32` and byte range `0..255`
- Entry stub: `0xC3` (`JP nn`) or `0x00 0xC3` (`NOP; JP nn`)
- Entry target: LE16 in `0x0000..0x7FFF`
- `rom_size_kb` (`0x04`): `{32, 64, 128}` (note: `256` exceeds single-byte range `0..255` and is rejected by the byte-range check)
- `mapper_code` (`0x05`): `{0, 1, 2}` (`0`=flat, `1`=bank0, `2`=MD2)
- `flags` (`0x06`): reserved bits `0xF8` must be `0` (`0..7`)
- Label (`0x08..0x0F`): 8-byte printable ASCII/space (`32..126`)
- Checksum (`0x1E..0x1F`): LE16 sum of bytes `0x00..0x1D` modulo `65536`

## Error Codes
- `0`: valid Mega Duck cartridge header
- `1`: truncated header (`buf_len < 32`)
- `2`: header byte outside `0..255`
- `3`: bad entry opcode
- `4`: OOB entry target (`> 0x7FFF`)
- `5`: invalid `rom_size_kb`
- `6`: unknown `mapper_code`
- `7`: reserved flag bits set
- `8`: non-printable ASCII label byte
- `9`: 16-bit header checksum mismatch

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mega-duck-md-hdr-pure-gs/mega_duck_md_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mega-duck-md-hdr-pure-gs/mega_duck_md_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results
- Self-tests: `44/44` PASS (14 positive, 30 negative)
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- Summary slots: `7936..7943` (`all_ok=1`, `total=44`, `ver=1`, `det=1`, `zero_libc=1`, `magic=0x4D44554B` / `"MDUK"`)
