# beos-pef-app-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Classic Mac OS / BeOS PowerPC Preferred Executable Format (`.pef`, `"Joy!peff"`) 40-byte container headers and 28-byte section header tables.

## Validated Layout
- `0x00..0x03`: Tag1 `"Joy!"` (`0x4A6F7921`)
- `0x04..0x07`: Tag2 `"peff"` (`0x70656666`)
- `0x08..0x0B`: Architecture (`"pwpc"` or `"m68k"`)
- `0x0C..0x0F`: BE32 `format_version == 1` (bit-31 guarded)
- `0x10..0x13`: BE32 `date_time_stamp`
- `0x14..0x17`: BE32 `old_def_version`
- `0x18..0x1B`: BE32 `old_imp_version`
- `0x1C..0x1F`: BE32 `current_version`
- `0x20..0x21`: BE16 `section_count` (`1..32`)
- `0x22..0x23`: BE16 `inst_section_count` (`<= section_count`)
- `0x24..0x27`: BE32 `reserved_a == 0`
- Flat walk of `section_count` 28-byte section headers at `0x28 + i * 28`: checks table bounds, bit-31 guards on `packed_size` (`+16`) and `container_offset` (`+20`), and overflow-safe `container_offset + packed_size <= buf_len`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  beos_pef_app_hdr_pure_gs_gate.gs beos_pef_app_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```
- `44/44 PASS` (`22` Group A header/framing + `22` Group B section-walk/bounds/bit-31)
- Summary ABI at `s[16000..16006]`: `(1, 44, 44, 0, 22, 1, 0x504546)`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
