# zx-rzx-inp-pure-gs

Pure-GS zero-libc static ELF64 validator gate for ZX Spectrum `.rzx` input recording files (`"RZX!"` 10-byte header and tagged block stream framing).

## Validated Rules
- Buffer length >= 10 bytes (`0x0A`)
- Exact 4-byte ASCII magic `"RZX!"` (`0x52 0x5A 0x58 0x21`) at `0x00..0x03`
- `major_ver == 0` at `0x04`
- `minor_ver` in `{12, 13}` at `0x05`
- LE32 `flags` at `0x06..0x09` strictly `0` (all reserved bits clear)
- Flat iterative walk (bounded, no nested `iterate`) of tagged blocks starting at `0x0A`:
  - `block_id` in `{0x10 (creator), 0x11 (security), 0x12 (sig), 0x30 (snapshot), 0x80 (input)}`
  - LE32 `block_len >= 5`, no bit-31 signed overflow (`b3 < 0x80`), and fits cleanly within `buf_len`

## Build & Run
Built deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  zx_rzx_inp_pure_gs_gate.gs zx_rzx_inp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `s[0]=0x525A5821` (`"RZX!"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK` (`1`), with per-vector status flags in `s[16..59]`.

## Self-Test Coverage
- `44` built-in self-test vectors (`16` valid, `28` invalid) covering header truncation, magic, major/minor versions, reserved flags, block header truncation, unknown `block_id`, bit-31 overflow, OOB `block_len`, and `block_len < 5`.
