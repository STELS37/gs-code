# redocly-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Redocly CLI API linter/bundler configuration (`redocly.json`).

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `$schema`, `apis`, `extends`, `rules`, `decorators`, `features`, `theme`, `plugins`, `organization`, `region`, `referenceDocs`, `telemetry`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile redocly_json_cfg_hdr_pure_gs_gate.gs redocly_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `redocly_json_cfg_hdr_pure_gs_gate.elf` (60314 B, SHA-256 `5d1853d1b02e7433fe6475e6341751489f6e823b3071eedf08b1134804d203df`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x5244434C` (`RDCL`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `7b0b575bac0c95e15e715b8f5a1218c988c6a0b863f7051d6123e630c5806d15`.
