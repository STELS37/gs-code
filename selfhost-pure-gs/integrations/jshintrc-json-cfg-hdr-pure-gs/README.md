# jshintrc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for JSHint `.jshintrc` JSON configuration files.

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 13-bit duplicate top-level key mask covering:
  - `esversion` (integer `3`, `5..13`, or `2015..2025`)
  - `node`, `browser`, `undef`, `curly`, `eqeqeq`, `asi` (boolean)
  - `unused` (boolean or `"vars"` | `"strict"`)
  - `strict` (boolean or `"global"` | `"implied"`)
  - `indent` (integer `1..16`)
  - `maxlen` (integer `1..500`)
  - `quotmark` (boolean or `"single"` | `"double"`)
  - `globals` (object mapping non-empty string keys to boolean values)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `3a0c24cca1df1df058f6380fd60eaa6a7be0b19bbab35dcdaed11dcc204bb039`)
- Binary size: `55274` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
