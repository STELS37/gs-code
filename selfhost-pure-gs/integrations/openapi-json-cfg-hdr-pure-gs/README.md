# openapi-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for OpenAPI 3.0/3.1 JSON specification root objects.

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `openapi`, `info`, `jsonSchemaDialect`, `servers`, `paths`, `webhooks`, `components`, `security`, `tags`, `externalDocs`, `$schema`, `x-version`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile openapi_json_cfg_hdr_pure_gs_gate.gs openapi_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `openapi_json_cfg_hdr_pure_gs_gate.elf` (61210 B, SHA-256 `bea92ebd43eba66a4cc57f58828a744844e6a2261b6cf0b12bbc4ba4ae6c0be8`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x4F415049` (`OAPI`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `30e74c09a2994683f8bb0b5950a3e00c071f8545ee8a445c1968e17ffb640b77`.
