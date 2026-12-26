# dprint-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for dprint `dprint.json` code formatter configuration (pivoted from existing `oxlintrc-json-cfg-hdr-pure-gs`, `knip-json-cfg-hdr-pure-gs`, and `turbo-json-cfg-hdr-pure-gs`).

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `$schema` (non-empty string)
  - `lineWidth` (integer `20..500`), `indentWidth` (integer `1..16`)
  - `useTabs`, `incremental` (boolean)
  - `newLineKind` (`"auto"` | `"lf"` | `"crlf"` | `"system"`)
  - `includes`, `excludes`, `plugins` (array of non-empty strings)
  - `extends` (non-empty string or array of non-empty strings)
  - `typescript`, `json`, `markdown`, `toml` (object)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `50f1956e7fe259d67c59678130c3538eec043230ccd69994130d590f92ebef16`)
- Binary size: `62682` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
