# editorconfig-ini-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for `.editorconfig` INI specification files.

## Rules Validated
- ASCII-only input (`LF`/`CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, and non-ASCII `>= 0x80`).
- Full-line `#` and `;` comments and blank lines.
- Optional preamble `root = true|false` (only before first section; rejects duplicate `root` and non-`root` keys before first section).
- Glob section headers `[...]`: non-empty, balanced `[`/`]` and `{`/`}`, backslash escapes supported, rejects trailing text after closing `]`.
- Strict section property allowlist & duplicate rejection per section:
  - `indent_style`: `tab` | `space`
  - `indent_size`: `1..16` | `tab`
  - `tab_width`: `1..16`
  - `end_of_line`: `lf` | `cr` | `crlf`
  - `charset`: `latin1` | `utf-8` | `utf-8-bom` | `utf-16be` | `utf-16le`
  - `trim_trailing_whitespace`: `true` | `false`
  - `insert_final_newline`: `true` | `false`

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/editorconfig-ini-hdr-pure-gs/editorconfig_ini_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/editorconfig-ini-hdr-pure-gs/editorconfig_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x45444346` (`"EDCF"`)
- Output: `32768` bytes (`8192` `i32` words): `[MAGIC, PASS, FAIL, TOTAL, ALL_OK, v0..v45]`
- Self-test: `46/46 PASS` (`v0..v45`)
