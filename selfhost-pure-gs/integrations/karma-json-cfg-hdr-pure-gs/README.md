# karma-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Karma `karma.conf.json` test runner configuration.

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `frameworks`, `files`, `exclude`, `reporters`, `browsers` (array of non-empty strings)
  - `preprocessors` (object)
  - `port` (integer `1..65535`), `concurrency` (integer `1..64`), `browserDisconnectTimeout` (integer `1..600000`)
  - `colors`, `autoWatch`, `singleRun` (boolean)
  - `logLevel` (`"OFF"` | `"ERROR"` | `"WARN"` | `"INFO"` | `"DEBUG"` | `"DISABLE"`)
  - `basePath` (non-empty string)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `dc869033b7c5c44c3538be5ffcc0134fed72b5090e59aa9e396b518d5fa7f323`)
- Binary size: `62138` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
