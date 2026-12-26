# `eslint-rc-json-hdr-pure-gs`

Standalone Pure-GS zero-libc ELF64 validator for `.eslintrc.json` configuration files.

## Scope

- Enforces a root JSON object with `>= 1` key, balanced `{}`/`[]` nesting (depth `<= 16`), no trailing commas/data, and no unescaped control bytes (`< 32`).
- Allowlists top-level keys `root`, `env`, `extends`, `parserOptions`, and `rules`; rejects unknown or duplicate top-level keys via a 5-bit integer mask.
- Validates `root` (bool), `env` (object of bools), `extends` (string or string array), `parserOptions` (`ecmaVersion` integer `2015..2025` or `"latest"`, `sourceType` in `{"module", "script"}`).
- Validates `rules` entries as `0 | 1 | 2 | "off" | "warn" | "error"` or non-empty arrays starting with one of those severities.

## Self-Test & Build

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Geometry: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: stdin `uint64(8192)` + `8192 * 4` zero bytes; stdout `8192` little-endian `i32` slots (`[0..43]` per-test flags, `[60]=passed`, `[61]=total=44`).
- Verification: `44/44 PASS` under `env -i PATH=""`, 2x deterministic build (`DET=1`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
