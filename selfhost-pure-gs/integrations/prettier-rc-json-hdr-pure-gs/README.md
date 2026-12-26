# `prettier-rc-json-hdr-pure-gs`

Standalone Pure-GS zero-libc ELF64 validator for `.prettierrc.json` configuration files.

## Scope

- Enforces a flat root JSON object with at least one key, balanced braces, no trailing commas or trailing data, and no unescaped control bytes (`< 32`).
- Rejects unknown or duplicate keys using a 10-bit integer seen-key mask.
- Validates integer bounds on `printWidth` (`20..240`) and `tabWidth` (`1..16`).
- Validates booleans `useTabs`, `semi`, `singleQuote`, and `bracketSpacing`.
- Validates enum strings: `trailingComma` (`none`, `es5`, `all`), `arrowParens` (`always`, `avoid`), `endOfLine` (`lf`, `crlf`, `cr`, `auto`), and `proseWrap` (`always`, `never`, `preserve`).

## Self-Test & Build

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Geometry: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: stdin `uint64(8192)` + `8192 * 4` zero bytes; stdout `8192` little-endian `i32` slots (`[0..43]` per-test flags, `[60]=passed`, `[61]=total=44`).
- Verification: `44/44 PASS` under `env -i PATH=""`, 2x deterministic build (`DET=1`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
