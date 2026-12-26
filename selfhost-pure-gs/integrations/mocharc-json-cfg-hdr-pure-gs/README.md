# mocharc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Mocha `.mocharc.json` test runner configuration (pivoted from existing `jest-json-cfg-hdr-pure-gs`).

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `spec`, `require` (non-empty string or array of non-empty strings)
  - `extension` (array of non-empty strings)
  - `reporter` (non-empty string)
  - `ui` (`"bdd"` | `"tdd"` | `"qunit"` | `"exports"`)
  - `timeout` (integer `0..600000`), `retries` (integer `0..10`), `jobs` (integer `1..256`), `slow` (integer `1..60000`)
  - `bail`, `parallel`, `recursive`, `watch`, `color` (boolean)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `387177720593ed320b39938df72499bfdae8ecfe53d737f8b082f9f73f91f16e`)
- Binary size: `55290` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
