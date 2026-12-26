# bowerrc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Bower `.bowerrc` JSON configuration files.

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `directory`, `user-agent`, `cwd`, `shorthand-resolver` (non-empty string)
  - `analytics`, `strict-ssl`, `color`, `interactive`, `save`, `save-exact` (boolean)
  - `timeout` (integer `1..600000`)
  - `registry`, `ca` (non-empty string or object)
  - `ignoredDependencies` (array of non-empty strings)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `a035c70f6c272b1579cdafc709ab90f6208bd025fb370848fe35db7cfe0dc830`)
- Binary size: `64394` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
