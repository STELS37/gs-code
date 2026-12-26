# prg-c64-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for **Commodore 64 PC64 (`.p00`) 26-byte container headers** and **raw `.prg` load-address bounds**.

## Scope
- **PC64 `.p00` mode (`mode == 0`)**:
  - `buf_len` bounds: `29 <= buf_len <= 65564` (26-byte header + 2-byte LE16 load address + `1..65536`-byte payload).
  - Exact 8-byte signature `"C64File\0"` at offsets `0..7`.
  - Non-empty 16-byte NUL-padded printable ASCII (`0x20..0x7E`) filename at offsets `8..23`; rejects control bytes, non-ASCII, and non-zero trailing bytes after the first NUL.
  - `reserved == 0` at offset `24` and `record_size == 0` at offset `25`.
  - LE16 `load_addr` at offsets `26..27` with anti-wraparound bound `load_addr + payload_len <= 65536`.
- **Raw `.prg` mode (`mode == 1`)**:
  - `buf_len` bounds: `3 <= buf_len <= 65538` (2-byte LE16 load address + `1..65536`-byte payload).
  - LE16 `load_addr` at offsets `0..1` with anti-wraparound bound `load_addr + payload_len <= 65536`.
- **Strict Pure-GS**: linear `s: ints`, flat `iterate()`, no recursion, no bit-31 shifts, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/prg-c64-hdr-pure-gs/prg_c64_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/prg-c64-hdr-pure-gs/prg_c64_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI
- Stdin: `uint64 LE(8192)` + `32768` zero bytes (runs under `env -i PATH=""`).
- Stdout: `32768` bytes (`8192 x int32 LE`):
  - `s[0]`: magic `0x50303047` (`"P00G"`)
  - `s[1]`: `PASS` (`46`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`46`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[10 + idx*3 .. +2]`: `(ok, expected, got)` for all 46 self-test vectors.
