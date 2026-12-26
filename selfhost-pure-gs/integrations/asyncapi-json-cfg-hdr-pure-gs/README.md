# asyncapi-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for AsyncAPI 2.x/3.0 JSON specification root objects.

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `asyncapi`, `id`, `info`, `defaultContentType`, `servers`, `channels`, `operations`, `components`, `tags`, `externalDocs`, `$schema`, `x-version`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile asyncapi_json_cfg_hdr_pure_gs_gate.gs asyncapi_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `asyncapi_json_cfg_hdr_pure_gs_gate.elf` (63482 B, SHA-256 `ca7cdfee485c7cb0e345909bf205b7e8b9d6bcdbde7246abf0ffcabc8df3df87`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x4153594E` (`ASYN`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `7f4c4aebf8ce94a519ff5cbf77fe6a25e9e3903d0d2f06f6445895018fdf2441`.
