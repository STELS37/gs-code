# spectrum-trd-scl-pure-gs

Pure-GS zero-libc static ELF64 validator gate for ZX Spectrum TR-DOS `.scl` disk image files (`"SINCLAIR"` 9-byte header and 14-byte file descriptor table).

## Validated Rules
- Buffer length >= 9 bytes (`0x09`)
- Exact 8-byte ASCII magic `"SINCLAIR"` at `0x00..0x07`
- `file_count` at `0x08` in `1..128`
- Directory table bounds: `9 + file_count * 14 <= buf_len`
- Flat iterative walk (bounded to 128 entries, no nested `iterate`) over 14-byte file descriptors:
  - 8-byte printable ASCII filename (`0x20..0x7E`)
  - `file_type` in `{'B', 'C', 'D', '#'}`
  - LE16 `start_addr` and `length`
  - `sectors_count >= 1`
- Payload size check with no bit-31 signed `i32` overflow: `9 + file_count * 14 + sum(sectors_count) * 256 <= buf_len`

## Build & Run
Built deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  spectrum_trd_scl_pure_gs_gate.gs spectrum_trd_scl_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `s[0]=0x53434C47` (`"SCLG"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK` (`1`), with per-vector status flags in `s[16..59]`.

## Self-Test Coverage
- `44` built-in self-test vectors (`14` valid, `30` invalid) covering header truncation, magic, `file_count` bounds, directory truncation, printable ASCII filenames, `file_type` allowlist, non-zero `sectors_count`, and payload bounds.
