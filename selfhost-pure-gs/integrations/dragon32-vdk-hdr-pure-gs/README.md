# dragon32-vdk-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Dragon 32/64 & TRS-80 CoCo `.vdk` (`"dk"`) 12-byte disk image headers and geometry.

## Validated Rules
- Buffer length >= 12 bytes (`0x0C`)
- Exact 2-byte ASCII magic `"dk"` (`0x64 0x6B`) at `0x00..0x01`
- LE16 `header_size >= 12` (`0x02..0x03`)
- `vdk_version == 0x10` (`0x04`)
- `compat_version <= 0x10` (`0x05`)
- `num_tracks` in `1..85` (`0x08`)
- `num_sides` in `{1, 2}` (`0x09`)
- `flags` in `0x00..0x07` (`0x0A`, reserved bits clear)
- When uncompressed (`(compression_and_namelen & 7) == 0`): subtraction/overflow-safe geometry check `header_size <= buf_len && num_tracks * num_sides * 18 * 256 <= buf_len - header_size`

## Build & Run
Built deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  dragon32_vdk_hdr_pure_gs_gate.gs dragon32_vdk_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `s[0]=0x56444B47` (`"VDKG"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK` (`1`), with per-vector status flags in `s[16..59]`.

## Self-Test Coverage
- `44` built-in self-test vectors (`16` valid, `28` invalid) covering header truncation, `"dk"` magic, `header_size`, `vdk_version`, `compat_version`, `num_tracks`, `num_sides`, reserved `flags`, compressed bypass, and uncompressed geometry bounds.
