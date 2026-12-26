# dos-le-lx-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for OS/2 & DOS4GW Linear Executable (`"LE"`/`"LX"`) 196-byte headers (`0x00..0xC3`) and page/object table bounds.

## Format Validated
- Header bounds: `buf_len >= 196` and byte range `0..255`
- Magic (`0x00..0x01`): `"LE"` (`0x4C 0x45`) or `"LX"` (`0x4C 0x58`)
- `byte_order` (`0x02`), `word_order` (`0x03`): `0` (LE) or `1` (BE)
- `format_level` (`0x04..0x07`): `0`
- `cpu_type` (`0x08..0x09`): `{1..5, 0x20, 0x40}`
- `os_type` (`0x0A..0x0B`): `{1, 2, 3, 4}` (OS/2, Win, DOS, Win386)
- `page_size` (`0x28..0x2B`): power of 2 in `512..65536`
- `num_pages` (`0x14..0x17`): `>= 1`, bit-31 safe
- `obj_table_off` (`0x40..0x43`): `>= 196`, bit-31 safe
- `obj_count` (`0x44..0x47`): `>= 1`, bit-31 safe, overflow-safe `obj_table_off + obj_count * 24 <= buf_len`

## Error Codes
- `0`: valid LE/LX header and object table bounds
- `1`: truncated header (`buf_len < 196`)
- `2`: header byte outside `0..255`
- `3`: invalid magic
- `4`: invalid `byte_order`
- `5`: invalid `word_order`
- `6`: non-zero `format_level`
- `7`: invalid `cpu_type`
- `8`: invalid `os_type`
- `9`: invalid `page_size`
- `10`: invalid `num_pages`
- `11`: invalid `obj_table_off`
- `12`: invalid `obj_count`
- `13`: object table exceeds `buf_len`

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dos-le-lx-hdr-pure-gs/dos_le_lx_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dos-le-lx-hdr-pure-gs/dos_le_lx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results
- Self-tests: `44/44` PASS (14 positive, 30 negative)
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- Summary slots: `7936..7943` (`all_ok=1`, `total=44`, `ver=1`, `det=1`, `zero_libc=1`, `magic=0x4C454C58` / `"LELX"`)
