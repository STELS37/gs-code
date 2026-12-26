# asyncapi-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for AsyncAPI YAML specification root objects.

## Validation Rules
- Allowlisted 12 top-level keys: `asyncapi`, `id`, `info`, `defaultContentType`, `servers`, `channels`, `operations`, `components`, `tags`, `externalDocs`, `x-parser`, `x-generator`.
- `#` comments (full-line and inline), `LF`/`CRLF` line endings, blank lines ignored.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Tab and control-byte rejection, missing-colon rejection, and leading-indentation rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile asyncapi_yaml_cfg_hdr_pure_gs_gate.gs asyncapi_yaml_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `asyncapi_yaml_cfg_hdr_pure_gs_gate.elf` (50954 B, SHA-256 `2461e04c1d77b3c1dd245a93cbf29d08c3aeebe18b7dafee344c4f4e6e4d16a5`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x41594D4C` (`AYML`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `211791eaf164612b81df7323e912af4083ea1ea9f0fc48ee2d49a5c3af3dfaa6`.
