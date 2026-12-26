# qodana-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for JetBrains Qodana JSON configuration.

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `version`, `linter`, `bootstrap`, `projectJDK`, `resultsDir`, `reportDir`, `cacheDir` (non-empty string)
  - `profile`, `failureConditions`, `php`, `dotnet`, `script` (object)
  - `include`, `exclude` (array)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `5f2b96a5fa12124051cea5b3c90322964b4508ab545d6ab60d44d120dacec329`)
- Binary size: `62842` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
