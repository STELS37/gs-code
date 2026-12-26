# taprc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for node-tap `.taprc` JSON configuration.

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `reporter` (non-empty string)
  - `jobs` (integer `1..256`), `timeout` (integer `0..600000`)
  - `bail`, `check-coverage`, `color`, `watch` (boolean)
  - `branches`, `functions`, `lines`, `statements` (integer `0..100`)
  - `coverage-report` (non-empty string or array of non-empty strings)
  - `files`, `exclude` (array of non-empty strings)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `facecdf20f9d0185402abc8bff23127e970e52d1bc273deb7b46dda1c3ffe451`)
- Binary size: `56682` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
