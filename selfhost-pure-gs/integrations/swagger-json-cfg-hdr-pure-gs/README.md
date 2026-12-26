# swagger-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Swagger 2.0 JSON specification root objects.

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `swagger`, `info`, `host`, `basePath`, `schemes`, `consumes`, `produces`, `paths`, `definitions`, `parameters`, `responses`, `security`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile swagger_json_cfg_hdr_pure_gs_gate.gs swagger_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `swagger_json_cfg_hdr_pure_gs_gate.elf` (57594 B, SHA-256 `d32318c099657bb331efafae375c1cb4616f116ca261d8fc3725cdbd3a88c17a`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x53574147` (`SWAG`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `e1ffbfa71a34d25f6f89e20bb7c67d6c521953b8684b4c7e14f3c66b54295a76`.
