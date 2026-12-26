# css-grid-flex-subset-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for W3C CSS stylesheet rule-block framing, declaration syntax, balanced `{}` / `()` / `/* */` delimiters, quoted strings, and active-expression safety guards.

## Validated Rules
- Printable ASCII (`0x20..0x7E`) plus `\t`, `\n`, `\r` (rejects control bytes and non-ASCII).
- Optional `/* ... */` comments (rejects unterminated comments).
- Quoted strings `"..."` and `'...'` with `\` escapes (rejects unterminated strings).
- `>= 1` rule block `<selector> { <prop>: <value>; ... }` with non-empty selector and balanced `{}` and `()`.
- Property identifiers matching `[a-zA-Z-][a-zA-Z0-9-]*` (including CSS custom properties `--*`) with non-empty values.
- Case-insensitive rejection of dangerous legacy/active constructs: `expression(`, `javascript:`, `@import`.

## Files
- `css_grid_flex_subset_hdr_pure_gs_gate.gs` — Pure-GS S1 validator & 44-vector self-test gate.
- `css_grid_flex_subset_hdr_pure_gs_gate.elf` — Deterministically compiled static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/css-grid-flex-subset-hdr-pure-gs/css_grid_flex_subset_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/css-grid-flex-subset-hdr-pure-gs/css_grid_flex_subset_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Runtime ABI: stdin is `u64le(8192)` + `32768` zero bytes; stdout is `32768` bytes (`8192 x int32le`).
- `slot[0]` = `0x43535333` (`"CSS3"`)
- `slot[1]` = `PASS` (44)
- `slot[2]` = `FAIL` (0)
- `slot[3]` = `TOTAL` (44)
- `slot[4]` = `ALL_OK` (1)
- `slot[300..343]` = per-vector pass flags (sum = 44)
