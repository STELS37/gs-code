# cypress-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Cypress `cypress.json` E2E test runner configuration (pivoted from existing `stylelint-json-cfg-hdr-pure-gs`, `babel-rc-json-hdr-pure-gs`, and `swcrc-json-cfg-hdr-pure-gs`).

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `baseUrl`, `integrationFolder` (non-empty string)
  - `viewportWidth`, `viewportHeight` (integer `1..10000`)
  - `defaultCommandTimeout`, `pageLoadTimeout`, `requestTimeout`, `responseTimeout` (integer `1..600000`)
  - `video`, `screenshotOnRunFailure`, `chromeWebSecurity` (boolean)
  - `retries` (integer `0..10` or object)
  - `env` (object)
  - `testFiles` (non-empty string or array of non-empty strings)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `85099092ee3b333d3191d1287436a73ee827b78cc88588990d2a246cad370b5f`)
- Binary size: `68762` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
