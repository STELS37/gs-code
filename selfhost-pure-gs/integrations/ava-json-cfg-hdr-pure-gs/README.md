# ava-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for AVA `.ava.config.json` test runner configuration.

## Scope

- Strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`) rejection
- 14-bit duplicate top-level key mask covering:
  - `files`, `ignoredByWatcher`, `require`, `nodeArguments` (array of non-empty strings)
  - `extensions` (object or array of non-empty strings)
  - `timeout` (non-empty string or integer `1..600000`)
  - `concurrency` (integer `1..64`)
  - `failFast`, `failWithoutAssertions`, `verbose`, `tap`, `serial`, `workerThreads` (boolean)
  - `environmentVariables` (object)
- 48 embedded self-test vectors (20 valid, 28 invalid); output slots `[0..47]`, `[60]=passed`, `[61]=48`

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true` (2x identical SHA-256: `dddd0517c524e8b5ce75755b4addcf6bd87f78e922d91d94d2b254d96af97a1a`)
- Binary size: `64410` bytes
- Static ABI: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified
