# toc-cdrdao-txt-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for **CDRDAO (`.toc`) text disc descriptors** and track/ISRC/FILE/MSF rules.

## Scope
- **Line-by-Line Flat Validation** (up to 16 fixed-width 32-byte ASCII slots, no nested `iterate`):
  - Printable ASCII check rejecting binary/control bytes (`< 32` or `> 126`, excluding trailing NUL padding).
  - Disc type line (exactly one required): `CD_DA`, `CD_ROM`, `CD_ROM_XA`, `CD_I`.
  - `TRACK <mode>` allowlist: `AUDIO`, `MODE1`, `MODE1_RAW`, `MODE2`, `MODE2_RAW`, `MODE2_FORM1`, `MODE2_FORM2`.
  - Optional `ISRC`: exact 12 alphanumeric characters (quoted or unquoted).
  - `DATAFILE`/`AUDIOFILE "<name>"`: requires prior `TRACK`, non-empty printable filename, blocks `/`, `\`, and `..` path traversal, optional trailing MSF `mm:ss:ff` (`ss < 60`, `ff < 75`).
  - Optional `START`/`PREGAP <mm:ss:ff>` with `ss < 60`, `ff < 75`.
  - Allows blank lines and `//` comments; rejects unknown directives.
  - Global invariants: requires `disc_type == 1`, `track_cnt >= 1`, `file_cnt >= 1`.
- **Strict Pure-GS**: linear `s: ints`, flat `iterate()`, no recursion, no bit-31 shifts, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/toc-cdrdao-txt-pure-gs/toc_cdrdao_txt_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/toc-cdrdao-txt-pure-gs/toc_cdrdao_txt_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI
- Stdin: `uint64 LE(8192)` + `32768` zero bytes (runs under `env -i PATH=""`).
- Stdout: `32768` bytes (`8192 x int32 LE`):
  - `s[0]`: magic `0x544F4344` (`"TOCD"`)
  - `s[1]`: `PASS` (`44`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`44`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[10 + idx*3 .. +2]`: `(ok, expected, got)` for all 44 self-test vectors.
