# jest-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for Jest `jest.config.json` configuration files.

## Validated Rules
- Strict RFC 8259 JSON object at root (empty `{}` allowed; rejects trailing commas, unquoted keys, single quotes, bad escapes, bad numbers, unescaped control bytes `< 0x20`, trailing garbage, and nesting depth `> 8`).
- Allowlisted top-level keys (with duplicate rejection): `$schema`, `preset`, `testEnvironment`, `coverageDirectory` (string); `testMatch`, `testPathIgnorePatterns`, `setupFilesAfterEnv` (array of strings); `transform`, `moduleNameMapper`, `coverageThreshold` (object); `collectCoverage`, `verbose` (boolean); `maxWorkers` (non-negative integer or string).
- Max input length `256` bytes.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Environment: `env -i PATH=""`
- ELF size: `` bytes (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- ELF SHA-256: ``
- Self-test: `MAGIC=0x4A455354`, `48/48 PASS`, 2-run SHA-256 parity ``
